import { Hono, type Context } from "hono";
import { Types } from "mongoose";
import { z } from "zod";
import { Bed, Floor, Property, Room } from "../models";
import {
  accessiblePropertyIds,
  assertPropertyAccess,
  propertyFromRequest,
  requireAdmin,
  type AppEnv,
} from "../lib/auth";
import { badRequest, conflict, created, notFound, ok, pageParams, readJson, toId } from "../lib/http";
import { filesFrom, uploadFile } from "../lib/upload";
import {
  DEFAULT_FLOOR_NAMES,
  MAX_BEDS_PER_ROOM,
  MAX_FLOORS,
  activeStaysByBed,
  addBeds,
  bedCountsByRoom,
  compareBeds,
  compareRoomNumbers,
  linkPropertyToOwner,
  normaliseAmenities,
  resizeRoomBeds,
  roomRents,
  syncFloorRoomCount,
} from "../services/properties-structure";

/**
 * Property structure: properties → floors → rooms → beds, plus occupancy stats.
 * Several endpoints return a bare (non-envelope) body because that is what their frontend hooks read:
 *   GET /get-user-all-property, /get-user-property, /beds-information  → top-level fields
 *   GET /get-floor/:id → the floor object; GET /get-rooms/:floorId → an array of rooms
 */
const r = new Hono<AppEnv>();

// ---------- helpers ----------

/** Body for top-level (non-envelope) responses: keeps the envelope flags next to the payload. */
const bare = <T extends Record<string, unknown>>(c: Context, payload: T) =>
  c.json({ statusCode: 200, success: true, message: "Success", code: 200, ...payload });

const emptyToUndef = (v: unknown) => (v === "" || v === null ? undefined : v);
const money = z.preprocess(emptyToUndef, z.coerce.number().finite().min(0, "Amount cannot be negative").optional());
const optText = (max = 200) => z.preprocess(emptyToUndef, z.string().trim().max(max).optional());
const bool = z.preprocess((v) => (v === "true" ? true : v === "false" ? false : v), z.boolean());
/** "[...]" JSON text (multipart fields) -> array; any other string -> [string]. */
const asList = (v: string): unknown[] => {
  const s = v.trim();
  if (!s.startsWith("[")) return [s];
  try {
    const parsed: unknown = JSON.parse(s);
    return Array.isArray(parsed) ? parsed : [s];
  } catch {
    return [s];
  }
};
const stringList = z.preprocess(
  (v) => (v === undefined || v === null || v === "" ? undefined : typeof v === "string" ? asList(v) : v),
  z.array(z.string()).optional()
);
const imageInput = z.union([
  z.string().trim().url(),
  z.object({ url: z.string().trim().url(), label: z.string().trim().max(100).optional() }),
]);
const imageList = z.preprocess(
  (v) => (v === null || v === "" ? undefined : typeof v === "string" ? asList(v) : v),
  z.array(imageInput).max(20).optional()
);
const toImages = (list: z.infer<typeof imageInput>[]) =>
  list.map((i) => (typeof i === "string" ? { url: i, label: "" } : { url: i.url, label: i.label ?? "" }));

/** Reads a JSON body, or a multipart body (room forms may upload images under "images"). */
async function readBody(c: Context<AppEnv>): Promise<{ body: Record<string, unknown>; files: File[] }> {
  const ct = c.req.header("content-type") ?? "";
  if (!ct.includes("multipart/form-data")) return { body: await readJson(c), files: [] };
  const form = (await c.req.parseBody({ all: true })) as Record<string, unknown>;
  const files = filesFrom(form, "images");
  const body: Record<string, unknown> = {};
  for (const [rawKey, value] of Object.entries(form)) {
    const key = rawKey.endsWith("[]") ? rawKey.slice(0, -2) : rawKey;
    const values = (Array.isArray(value) ? value : [value]).filter((v) => typeof v === "string");
    if (!values.length) continue;
    body[key] = key === "amenities" || key === "images" ? values.flatMap(asList) : values[0];
  }
  return { body, files };
}

async function uploadRoomImages(files: File[]) {
  const urls = await Promise.all(files.map((f) => uploadFile(f, "kirayedar/rooms")));
  return urls.map((url) => ({ url, label: "" }));
}

async function loadFloor(c: Context<AppEnv>, id: string) {
  const floor = await Floor.findById(toId(id, "floorId")).lean();
  if (!floor) throw notFound("Floor not found");
  await assertPropertyAccess(c.get("user"), floor.propertyId);
  return floor;
}

async function loadRoom(c: Context<AppEnv>, id: string) {
  const room = await Room.findById(toId(id, "roomId")).lean();
  if (!room) throw notFound("Room not found");
  await assertPropertyAccess(c.get("user"), room.propertyId);
  return room;
}

type LeanRoom = NonNullable<Awaited<ReturnType<typeof loadRoom>>>;

/** A room as the UI reads it (TRoom), with live bed counts. */
function roomView(room: LeanRoom, counts?: { total: number; occupied: number; available: number }) {
  const totalBeds = room.totalBeds ?? counts?.total ?? 0;
  return {
    ...room,
    totalBeds,
    availableBeds: counts ? counts.available : (room.availableBeds ?? 0),
    occupiedBeds: counts ? counts.occupied : Math.max(0, totalBeds - (room.availableBeds ?? 0)),
    amenities: (room.amenities ?? []).map(String),
    images: room.images ?? [],
  };
}

const sortRooms = <T extends { roomSortIndex?: number | null; roomNumber: string }>(rooms: T[]) =>
  rooms.sort(
    (a, b) => (a.roomSortIndex ?? 0) - (b.roomSortIndex ?? 0) || compareRoomNumbers(a.roomNumber, b.roomNumber)
  );

// ---------- properties ----------

const propertyTypeField = z.string().trim().min(1, "Property type is required").max(50);

r.post("/add/properties", requireAdmin, async (c) => {
  const user = c.get("user");
  const body = z
    .object({
      name: z.string().trim().min(3, "Name must be at least 3 characters").max(120),
      location: z.string().trim().min(2, "Location is required").max(200),
      totalFloors: z.coerce.number().int().min(0).max(MAX_FLOORS, `A property can have at most ${MAX_FLOORS} floors`).default(0),
      type: propertyTypeField.default("Hostel"),
      email: z.preprocess(emptyToUndef, z.string().trim().toLowerCase().email("Enter a valid email").optional()),
      description: optText(2000),
      address: optText(500),
      pincode: optText(20),
      city: optText(100),
    })
    .parse(await readJson(c));

  const property = await Property.create({ ...body, createdBy: user._id });
  try {
    // Floors are created up front (Ground Floor, First Floor, ...), as the original backend did:
    // the property page lists floors and only lets owners add more.
    const floors = body.totalFloors
      ? await Floor.insertMany(
          DEFAULT_FLOOR_NAMES.slice(0, body.totalFloors).map((floorName, i) => ({
            propertyId: property._id,
            floorNumber: i + 1,
            floorName,
            totalRooms: 0,
          }))
        )
      : [];
    await linkPropertyToOwner(user._id, property._id);
    return created(c, { ...property.toObject(), floors: floors.map((f) => f.toObject()) }, "Property added successfully");
  } catch (err) {
    await Promise.all([Property.deleteOne({ _id: property._id }), Floor.deleteMany({ propertyId: property._id })]);
    throw err;
  }
});

/** Every property the user can open, with its floors (keyed by property id) and live counts. */
r.get("/get-user-all-property", async (c) => {
  const ids = await accessiblePropertyIds(c.get("user"));
  const [properties, floors, rooms] = await Promise.all([
    Property.find({ _id: { $in: ids } }).sort({ createdAt: 1 }).lean(),
    Floor.find({ propertyId: { $in: ids } }).sort({ floorNumber: 1, createdAt: 1 }).lean(),
    Room.find({ propertyId: { $in: ids } }, { propertyId: 1, floorId: 1 }).lean(),
  ]);
  const bedCounts = await bedCountsByRoom(rooms.map((x) => x._id));

  const roomsPerFloor = new Map<string, number>();
  const stats = new Map<string, { totalRooms: number; totalBeds: number; occupiedBeds: number }>();
  for (const room of rooms) {
    roomsPerFloor.set(String(room.floorId), (roomsPerFloor.get(String(room.floorId)) ?? 0) + 1);
    const s = stats.get(String(room.propertyId)) ?? { totalRooms: 0, totalBeds: 0, occupiedBeds: 0 };
    const b = bedCounts.get(String(room._id));
    s.totalRooms += 1;
    s.totalBeds += b?.total ?? 0;
    s.occupiedBeds += b?.occupied ?? 0;
    stats.set(String(room.propertyId), s);
  }

  const floorsByProperty: Record<string, unknown[]> = {};
  for (const p of properties) floorsByProperty[String(p._id)] = [];
  for (const f of floors) {
    floorsByProperty[String(f.propertyId)]?.push({ ...f, totalRooms: roomsPerFloor.get(String(f._id)) ?? 0 });
  }

  return bare(c, {
    properties: properties.map((p) => {
      const s = stats.get(String(p._id)) ?? { totalRooms: 0, totalBeds: 0, occupiedBeds: 0 };
      return {
        ...p,
        totalFloors: floorsByProperty[String(p._id)].length || p.totalFloors || 0,
        ...s,
        availableBeds: s.totalBeds - s.occupiedBeds,
      };
    }),
    hasProperty: properties.length > 0,
    floors: floorsByProperty,
  });
});

/** One property (?propertyId=); without one, the user's first accessible property. */
r.get("/get-user-property", async (c) => {
  const user = c.get("user");
  const raw = c.req.query("propertyId");
  const ids = await accessiblePropertyIds(user);
  let pid: Types.ObjectId | undefined;
  if (raw && raw !== "null" && raw !== "undefined") pid = await assertPropertyAccess(user, raw);
  else {
    const preferred = user.propertyId && ids.find((id) => String(id) === String(user.propertyId));
    pid = preferred || ids[0];
  }
  const property = pid ? await Property.findById(pid).lean() : null;
  if (raw && !property) throw notFound("Property not found");
  return bare(c, { hasProperty: ids.length > 0, property });
});

r.patch("/property/:id", async (c) => {
  const pid = await assertPropertyAccess(c.get("user"), c.req.param("id"));
  const date = z.preprocess(emptyToUndef, z.coerce.date().optional());
  const body = z
    .object({
      name: z.string().trim().min(3, "Name must be at least 3 characters").max(120),
      location: z.string().trim().min(2).max(200),
      type: propertyTypeField,
      email: z.preprocess(emptyToUndef, z.string().trim().toLowerCase().email("Enter a valid email").optional()),
      description: z.string().trim().max(2000),
      address: z.string().trim().max(500),
      pincode: z.string().trim().max(20),
      city: z.string().trim().max(100),
      maintenance: z
        .object({
          isOngoing: bool,
          description: z.string().trim().max(1000).optional(),
          startDate: date,
          endDate: date,
        })
        .refine((m) => !m.startDate || !m.endDate || m.endDate >= m.startDate, {
          message: "Maintenance end date must be after the start date",
          path: ["endDate"],
        }),
    })
    .partial()
    .parse(await readJson(c));

  const set: Record<string, unknown> = {};
  const unset: Record<string, 1> = {};
  for (const [k, v] of Object.entries(body)) {
    if (k === "maintenance" || v === undefined) continue;
    set[k] = v;
  }
  if ("email" in body && body.email === undefined) unset.email = 1;
  if (body.maintenance) {
    const m = body.maintenance;
    set.maintenance = {
      isOngoing: m.isOngoing,
      ...(m.description ? { description: m.description } : {}),
      ...(m.startDate ? { startDate: m.startDate } : {}),
      ...(m.endDate ? { endDate: m.endDate } : {}),
    };
  }
  const property = await Property.findByIdAndUpdate(
    pid,
    { ...(Object.keys(set).length ? { $set: set } : {}), ...(Object.keys(unset).length ? { $unset: unset } : {}) },
    { new: true, runValidators: true }
  ).lean();
  if (!property) throw notFound("Property not found");
  return ok(c, property, "Property updated successfully");
});

// ---------- floors ----------

r.post("/add/floor", async (c) => {
  const raw = await readJson(c);
  const pid = await propertyFromRequest(c, raw);
  const body = z
    .object({
      floorName: z.string().trim().min(1, "Floor name is required").max(60),
      floorNumber: z.coerce.number().int().min(0).max(200).optional(),
    })
    .parse(raw);

  const existing = await Floor.find({ propertyId: pid }, { floorNumber: 1, floorName: 1 }).lean();
  if (!(await Property.exists({ _id: pid }))) throw notFound("Property not found");
  if (existing.length >= MAX_FLOORS) throw badRequest(`A property can have at most ${MAX_FLOORS} floors`);
  if (existing.some((f) => f.floorName.trim().toLowerCase() === body.floorName.toLowerCase())) {
    throw conflict(`A floor named "${body.floorName}" already exists in this property`);
  }
  let floorNumber = body.floorNumber;
  if (floorNumber === undefined) floorNumber = existing.reduce((max, f) => Math.max(max, f.floorNumber), 0) + 1;
  else if (existing.some((f) => f.floorNumber === floorNumber)) throw conflict(`Floor number ${floorNumber} already exists`);

  const floor = await Floor.create({ propertyId: pid, floorName: body.floorName, floorNumber, totalRooms: 0 });
  await Property.updateOne({ _id: pid }, { $set: { totalFloors: existing.length + 1 } });
  return created(c, floor.toObject(), "Floor added successfully");
});

r.patch("/floors/:id", async (c) => {
  const floor = await loadFloor(c, c.req.param("id"));
  const body = z
    .object({
      floorName: z.string().trim().min(1, "Floor name is required").max(60).optional(),
      floorNumber: z.coerce.number().int().min(0).max(200).optional(),
    })
    .parse(await readJson(c));

  if (body.floorNumber !== undefined && body.floorNumber !== floor.floorNumber) {
    const clash = await Floor.exists({ propertyId: floor.propertyId, floorNumber: body.floorNumber, _id: { $ne: floor._id } });
    if (clash) throw conflict(`Floor number ${body.floorNumber} is already used by another floor`);
  }
  const updated = await Floor.findByIdAndUpdate(floor._id, { $set: body }, { new: true }).lean();
  return ok(c, updated, "Floor updated successfully");
});

/** Bare floor object (the hook reads data.floorName / data.totalRooms directly). */
r.get("/get-floor/:id", async (c) => {
  const floor = await loadFloor(c, c.req.param("id"));
  const totalRooms = await Room.countDocuments({ floorId: floor._id });
  return c.json({ ...floor, totalRooms });
});

/** Floors of a property with their rooms (guest filters). */
r.get("/properties/:id/floors", async (c) => {
  const pid = await assertPropertyAccess(c.get("user"), c.req.param("id"));
  const [floors, rooms] = await Promise.all([
    Floor.find({ propertyId: pid }).sort({ floorNumber: 1, createdAt: 1 }).lean(),
    Room.find(
      { propertyId: pid },
      { floorId: 1, roomNumber: 1, roomSortIndex: 1, rentType: 1, totalBeds: 1, isActive: 1 }
    ).lean(),
  ]);
  const counts = await bedCountsByRoom(rooms.map((x) => x._id));
  sortRooms(rooms);
  const data = floors.map((f) => {
    const own = rooms.filter((x) => String(x.floorId) === String(f._id));
    return {
      ...f,
      totalRooms: own.length,
      rooms: own.map((x) => ({
        _id: x._id,
        roomNumber: x.roomNumber,
        rentType: x.rentType,
        totalBeds: x.totalBeds,
        availableBeds: counts.get(String(x._id))?.available ?? 0,
        isActive: x.isActive,
      })),
    };
  });
  return ok(c, data);
});

// ---------- rooms ----------

const rentType = z.enum(["shared", "private"]);

r.post("/add/room", async (c) => {
  const { body: raw, files } = await readBody(c);
  const body = z
    .object({
      floorId: z.string(),
      propertyId: z.string().optional(),
      roomNumber: z.preprocess((v) => (typeof v === "number" ? String(v) : v), z.string().trim().min(1, "Room number is required").max(20)),
      totalBeds: z.coerce
        .number({ invalid_type_error: "Select the number of beds" })
        .int()
        .min(1, "A room needs at least 1 bed")
        .max(MAX_BEDS_PER_ROOM, `A room can have at most ${MAX_BEDS_PER_ROOM} beds`),
      rentType: rentType.default("shared"),
      sharedRentPerBed: money,
      privateRoomRent: money,
      depositAmount: money,
      amenities: stringList,
      images: imageList,
      isActive: bool.optional(),
    })
    .parse(raw);

  const floor = await loadFloor(c, body.floorId);
  if (body.propertyId && String(body.propertyId) !== String(floor.propertyId)) {
    throw badRequest("This floor does not belong to the selected property");
  }
  if (await Room.exists({ floorId: floor._id, roomNumber: body.roomNumber })) {
    throw conflict(`Room ${body.roomNumber} already exists on this floor`);
  }
  const rents = roomRents(body.rentType, body.totalBeds, body.sharedRentPerBed, body.privateRoomRent);
  const images = [...toImages(body.images ?? []), ...(await uploadRoomImages(files))];
  const last = await Room.findOne({ floorId: floor._id }, { roomSortIndex: 1 }).sort({ roomSortIndex: -1 }).lean();

  const room = await Room.create({
    propertyId: floor.propertyId,
    floorId: floor._id,
    roomNumber: body.roomNumber,
    totalBeds: body.totalBeds,
    availableBeds: body.totalBeds,
    roomSortIndex: (last?.roomSortIndex ?? 0) + 1,
    rentType: body.rentType,
    ...rents,
    depositAmount: body.depositAmount ?? 0,
    amenities: normaliseAmenities(body.amenities) ?? [],
    images,
    isActive: body.isActive ?? true,
  });
  try {
    const beds = await addBeds({ _id: room._id, floorId: floor._id }, body.totalBeds);
    await syncFloorRoomCount(floor._id);
    const roomObj = room.toObject();
    return created(c, { room: roomView(roomObj as LeanRoom), bed: beds.sort(compareBeds) }, "Room added successfully");
  } catch (err) {
    await Promise.all([Room.deleteOne({ _id: room._id }), Bed.deleteMany({ roomId: room._id })]);
    throw err;
  }
});

r.patch("/rooms/:id", async (c) => {
  const room = await loadRoom(c, c.req.param("id"));
  const { body: raw, files } = await readBody(c);
  const body = z
    .object({
      roomNumber: z.preprocess((v) => (typeof v === "number" ? String(v) : v), z.string().trim().min(1).max(20)).optional(),
      totalBeds: z.coerce.number().int().min(1, "A room needs at least 1 bed").max(MAX_BEDS_PER_ROOM).optional(),
      rentType: rentType.optional(),
      sharedRentPerBed: money,
      privateRoomRent: money,
      depositAmount: money,
      amenities: stringList,
      images: imageList,
      isActive: bool.optional(),
    })
    .parse(raw);

  if (body.roomNumber && body.roomNumber !== room.roomNumber) {
    const clash = await Room.exists({ floorId: room.floorId, roomNumber: body.roomNumber, _id: { $ne: room._id } });
    if (clash) throw conflict(`Room ${body.roomNumber} already exists on this floor`);
  }

  const set: Record<string, unknown> = {};
  if (body.roomNumber) set.roomNumber = body.roomNumber;
  if (body.isActive !== undefined) set.isActive = body.isActive;
  if (body.depositAmount !== undefined) set.depositAmount = body.depositAmount;
  const amenities = normaliseAmenities(body.amenities);
  if (amenities) set.amenities = amenities;
  if (body.images !== undefined || files.length) {
    set.images = [...(body.images ? toImages(body.images) : (room.images ?? [])), ...(await uploadRoomImages(files))];
  }

  // Validate rents against the target bed count before touching beds, so a refusal changes nothing.
  const totalBeds = body.totalBeds ?? room.totalBeds;
  const type = (body.rentType ?? room.rentType ?? "shared") as "shared" | "private";
  const rentTouched =
    body.rentType !== undefined || body.sharedRentPerBed !== undefined || body.privateRoomRent !== undefined || totalBeds !== room.totalBeds;
  if (rentTouched) {
    Object.assign(
      set,
      { rentType: type },
      roomRents(
        type,
        totalBeds,
        body.sharedRentPerBed ?? (type === "shared" ? (room.sharedRentPerBed ?? undefined) : undefined),
        body.privateRoomRent ?? (type === "private" ? (room.privateRoomRent ?? undefined) : undefined)
      )
    );
  }

  // Bed count change: adds beds, or removes free beds only (409 if occupied beds would go).
  if (totalBeds !== room.totalBeds) {
    const res = await resizeRoomBeds({ _id: room._id, floorId: room.floorId }, totalBeds);
    set.totalBeds = res.totalBeds;
    set.availableBeds = res.availableBeds;
  }

  const updated = await Room.findByIdAndUpdate(room._id, { $set: set }, { new: true, runValidators: true }).lean();
  const counts = await bedCountsByRoom([room._id]);
  return ok(c, roomView(updated as LeanRoom, counts.get(String(room._id))), "Room updated successfully");
});

/** Bare array of the floor's rooms in display order (the hook uses the array directly). */
r.get("/get-rooms/:floorId", async (c) => {
  const floor = await loadFloor(c, c.req.param("floorId"));
  const rooms = sortRooms(await Room.find({ floorId: floor._id }).lean());
  const counts = await bedCountsByRoom(rooms.map((x) => x._id));
  return c.json(rooms.map((room) => roomView(room, counts.get(String(room._id)) ?? { total: 0, occupied: 0, available: 0 })));
});

/** Swaps the display position of two rooms on the same floor. */
r.post("/swap-room-sort", async (c) => {
  const raw = await readJson(c);
  const body = z.object({ roomId1: z.string(), roomId2: z.string() }).parse(raw);
  if (body.roomId1 === body.roomId2) throw badRequest("Pick two different rooms to swap");
  const [a, b] = await Promise.all([loadRoom(c, body.roomId1), loadRoom(c, body.roomId2)]);
  const qp = c.req.query("propertyId");
  if (qp) {
    const pid = await propertyFromRequest(c);
    if (String(a.propertyId) !== String(pid) || String(b.propertyId) !== String(pid)) {
      throw badRequest("These rooms do not belong to the selected property");
    }
  }
  if (String(a.floorId) !== String(b.floorId)) throw badRequest("Only rooms on the same floor can be swapped");

  // Normalise the floor's order to 1..N (old data may have gaps or ties), then swap the two positions.
  const rooms = sortRooms(await Room.find({ floorId: a.floorId }, { roomNumber: 1, roomSortIndex: 1 }).lean());
  const order = rooms.map((x) => String(x._id));
  const i = order.indexOf(String(a._id));
  const j = order.indexOf(String(b._id));
  [order[i], order[j]] = [order[j], order[i]];
  const ops = order
    .map((id, idx) => ({ id, idx: idx + 1 }))
    .filter(({ id, idx }) => rooms.find((x) => String(x._id) === id)?.roomSortIndex !== idx)
    .map(({ id, idx }) => ({ updateOne: { filter: { _id: new Types.ObjectId(id) }, update: { $set: { roomSortIndex: idx } } } }));
  if (ops.length) await Room.bulkWrite(ops);

  const byId = new Map(rooms.map((x) => [String(x._id), x]));
  return ok(
    c,
    order.map((id, idx) => ({ _id: id, roomNumber: byId.get(id)?.roomNumber, roomSortIndex: idx + 1 })),
    "Rooms swapped"
  );
});

// ---------- beds ----------

/** Beds of a room; occupied beds carry an assignedTenant summary from the active stay. */
r.get("/get-beds/:roomId", async (c) => {
  const room = await loadRoom(c, c.req.param("roomId"));
  const beds = (await Bed.find({ roomId: room._id }).lean()).sort(compareBeds);
  const stays = await activeStaysByBed(beds.map((b) => b._id));
  return ok(
    c,
    beds.map((b) => {
      const assignedTenant = b.rentStatus === "occupied" ? stays.get(String(b._id)) : undefined;
      return { ...b, seaterType: room.rentType, ...(assignedTenant ? { assignedTenant } : {}) };
    })
  );
});

/** Paginated bed list for printing QR codes (?propertyId, ?page, ?roomId). */
r.get("/beds-information", async (c) => {
  const pid = await propertyFromRequest(c);
  const { page, limit } = pageParams(c, 10);
  const roomIdRaw = c.req.query("roomId");
  const roomFilter = roomIdRaw ? toId(roomIdRaw, "roomId") : undefined;

  const [property, floors, rooms] = await Promise.all([
    Property.findById(pid, { name: 1, location: 1 }).lean(),
    Floor.find({ propertyId: pid }, { floorName: 1, floorNumber: 1 }).sort({ floorNumber: 1 }).lean(),
    Room.find({ propertyId: pid }, { floorId: 1, roomNumber: 1, roomSortIndex: 1 }).lean(),
  ]);
  if (!property) throw notFound("Property not found");
  if (roomFilter && !rooms.some((x) => String(x._id) === String(roomFilter))) {
    throw badRequest("This room does not belong to the selected property");
  }

  const floorOrder = new Map(floors.map((f, i) => [String(f._id), i]));
  const floorName = new Map(floors.map((f) => [String(f._id), f.floorName || `Floor ${f.floorNumber}`]));
  rooms.sort(
    (x, y) =>
      (floorOrder.get(String(x.floorId)) ?? 999) - (floorOrder.get(String(y.floorId)) ?? 999) ||
      (x.roomSortIndex ?? 0) - (y.roomSortIndex ?? 0) ||
      compareRoomNumbers(x.roomNumber, y.roomNumber)
  );
  const roomOrder = new Map(rooms.map((x, i) => [String(x._id), i]));
  const roomById = new Map(rooms.map((x) => [String(x._id), x]));

  const beds = await Bed.find(
    { roomId: roomFilter ? roomFilter : { $in: rooms.map((x) => x._id) } },
    { roomId: 1, floorId: 1, bedNumber: 1, rentStatus: 1 }
  ).lean();
  beds.sort((x, y) => (roomOrder.get(String(x.roomId)) ?? 0) - (roomOrder.get(String(y.roomId)) ?? 0) || compareBeds(x, y));

  const totalBeds = beds.length;
  const totalPages = Math.max(1, Math.ceil(totalBeds / limit));
  const pageBeds = beds.slice((page - 1) * limit, page * limit).map((b) => {
    const room = roomById.get(String(b.roomId));
    return {
      _id: b._id,
      floorId: room?.floorId ?? b.floorId,
      roomId: b.roomId,
      floorName: floorName.get(String(room?.floorId ?? b.floorId)) ?? "",
      roomNumber: room?.roomNumber ?? "",
      bedNumber: b.bedNumber,
      rentStatus: b.rentStatus,
    };
  });

  return bare(c, {
    property: { _id: property._id, name: property.name, location: property.location },
    beds: pageBeds,
    rooms: rooms.map((x) => ({ _id: x._id, roomNumber: x.roomNumber, floorId: x.floorId })),
    pagination: { totalPages, currentPage: page, totalBeds, limit },
  });
});

// ---------- occupancy ----------

r.get("/property/occupancy", async (c) => {
  const pid = await propertyFromRequest(c);
  const rooms = await Room.find({ propertyId: pid }, { _id: 1 }).lean();
  const counts = await bedCountsByRoom(rooms.map((x) => x._id));
  let totalBeds = 0;
  let occupiedBeds = 0;
  for (const v of counts.values()) {
    totalBeds += v.total;
    occupiedBeds += v.occupied;
  }
  return ok(c, {
    propertyId: pid,
    totalRooms: rooms.length,
    totalBeds,
    occupiedBeds,
    availableBeds: totalBeds - occupiedBeds,
    occupancyRate: totalBeds ? Math.round((occupiedBeds / totalBeds) * 1000) / 10 : 0,
  });
});

/** Paginated per-room occupancy (?propertyId, ?floorId, ?page) plus the floor list for the filter. */
r.get("/property/room-wise-occupancy", async (c) => {
  const pid = await propertyFromRequest(c);
  const { page, limit } = pageParams(c, 10);
  const floorIdRaw = c.req.query("floorId");
  const floorFilter = floorIdRaw && floorIdRaw !== "undefined" && floorIdRaw !== "all" ? toId(floorIdRaw, "floorId") : undefined;

  const floors = await Floor.find({ propertyId: pid }, { floorNumber: 1, floorName: 1 }).sort({ floorNumber: 1, createdAt: 1 }).lean();
  if (floorFilter && !floors.some((f) => String(f._id) === String(floorFilter))) {
    throw badRequest("This floor does not belong to the selected property");
  }
  const floorOrder = new Map(floors.map((f, i) => [String(f._id), i]));
  const floorById = new Map(floors.map((f) => [String(f._id), f]));

  const rooms = await Room.find(
    { propertyId: pid, ...(floorFilter ? { floorId: floorFilter } : {}) },
    { floorId: 1, roomNumber: 1, roomSortIndex: 1, totalBeds: 1, rentType: 1, sharedRentPerBed: 1, privateRoomRent: 1 }
  ).lean();
  rooms.sort(
    (x, y) =>
      (floorOrder.get(String(x.floorId)) ?? 999) - (floorOrder.get(String(y.floorId)) ?? 999) ||
      (x.roomSortIndex ?? 0) - (y.roomSortIndex ?? 0) ||
      compareRoomNumbers(x.roomNumber, y.roomNumber)
  );
  const totalRooms = rooms.length;
  const pageRooms = rooms.slice((page - 1) * limit, page * limit);
  const ids = pageRooms.map((x) => x._id);
  const [counts, freeBeds] = await Promise.all([
    bedCountsByRoom(ids),
    Bed.find({ roomId: { $in: ids }, rentStatus: "available" }, { roomId: 1, bedNumber: 1 }).lean(),
  ]);
  const firstFree = new Map<string, Types.ObjectId>();
  for (const b of freeBeds.sort(compareBeds)) if (!firstFree.has(String(b.roomId))) firstFree.set(String(b.roomId), b._id);

  return c.json({
    statusCode: 200,
    success: true,
    message: "Success",
    code: 200,
    data: {
      rooms: pageRooms.map((x) => {
        const n = counts.get(String(x._id)) ?? { total: 0, occupied: 0, available: 0 };
        const f = floorById.get(String(x.floorId));
        return {
          roomId: x._id,
          roomNumber: x.roomNumber,
          totalBeds: n.total || x.totalBeds,
          availableBeds: n.available,
          occupiedBeds: n.occupied,
          floorId: x.floorId,
          floorNumber: f?.floorNumber ?? 0,
          floorName: f?.floorName ?? "",
          rentType: x.rentType,
          rentPerBed: x.rentType === "private" ? (x.privateRoomRent ?? 0) : (x.sharedRentPerBed ?? 0),
          bedId: firstFree.get(String(x._id)),
        };
      }),
      floors: floors.map((f) => ({ _id: f._id, floorNumber: f.floorNumber, floorName: f.floorName })),
    },
    currentPage: page,
    totalPages: Math.max(1, Math.ceil(totalRooms / limit)),
    totalRooms,
  });
});

export default r;

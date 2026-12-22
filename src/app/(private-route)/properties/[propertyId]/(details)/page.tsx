import Main from "./_components/main";

type Props = {
  params: Promise<{ propertyId: string }>
}

export async function generateMetadata(props: Props) {
  const params = await props.params;
  const { propertyId } = params;

  return {
    title: "Property",
    description: `Details for property with ID ${propertyId}`,
    layout: null,
  };
}

export default async function IndividualProperty(props: Props) {
  const param = await props.params;
  const propertyId = param.propertyId

  return <Main propertyId={propertyId} />
}
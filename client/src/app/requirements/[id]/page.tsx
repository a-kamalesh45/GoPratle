import RequirementDetails from '@/components/requirements/RequirementDetails';

export default async function RequirementPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <RequirementDetails requirementId={id} />;
}

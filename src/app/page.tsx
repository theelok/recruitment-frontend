import AssessmentClient from "@/components/AssessmentClient";

type PageProps = {
  searchParams: Promise<{ token?: string; name?: string }>;
};

function decodeParam(value?: string) {
  if (!value) return "";
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default async function Page({ searchParams }: PageProps) {
  const params = await searchParams;
  return (
    <AssessmentClient
      inviteToken={decodeParam(params.token)}
      initialCandidateName={decodeParam(params.name)}
    />
  );
}

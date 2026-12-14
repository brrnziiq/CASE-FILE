
import PublicScreenClient from "./PublicScreenClient";

type PageProps = {
  params: Promise<{
    code: string;
  }>;
};

export default async function PublicScreen({
  params,
}: PageProps) {
  const { code } = await params;

  return <PublicScreenClient code={code} />;
}

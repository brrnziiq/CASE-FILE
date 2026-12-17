
import GamePlayerRouter from "../../components/GamePlayerRouter";

type PlayPageProps = {
  params: Promise<{
    code: string;
  }>;
};

export default async function PlayPage({ params }: PlayPageProps) {
  const { code } = await params;

  return (
    <main className="min-h-screen bg-black px-4 py-8 text-white">
      <div className="mx-auto w-full max-w-xl">
        <header className="mb-8 border-b border-white/10 pb-5">
          <p className="text-xl font-black tracking-[0.2em]">
            CASE FILE<span className="text-[#A43B40]">.</span>
          </p>
          <p className="mt-2 text-[10px] tracking-[0.25em] text-white/40">
            PRIVATE PLAYER TERMINAL
          </p>
        </header>

        <GamePlayerRouter code={code} />
      </div>
    </main>
  );
}

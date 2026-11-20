import CreateFlow from "@/components/CreateFlow";
import { PrototypeBadge } from "@/components/ui";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col px-4 pb-10 pt-4">
      <header className="mb-4 flex items-center justify-between">
        <span className="whitespace-nowrap font-ui text-[15px] font-semibold tracking-tight">
          AI Storefront <span className="text-brand">Generator</span>
        </span>
        <PrototypeBadge />
      </header>
      <CreateFlow />
    </main>
  );
}

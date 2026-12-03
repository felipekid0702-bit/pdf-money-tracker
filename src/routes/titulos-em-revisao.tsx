import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { useAllMovements } from "@/hooks/useMovements";
import { formatBRL, formatDate, type Movement } from "@/lib/finance";

export const Route = createFileRoute("/titulos-em-revisao")({
  head: () => ({
    meta: [
      { title: "Títulos em revisão | FP Financeiro" },
      {
        name: "description",
        content: "Lista de títulos ausentes do último relatório do Bling para conferência.",
      },
    ],
  }),
  component: ReviewTitlesPage,
});

function ReviewTitlesPage() {
  const { data, isLoading, isError, error } = useAllMovements();
  const [search, setSearch] = useState("");
  const reviewTitles = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("pt-BR");
    return (data ?? [])
      .filter((movement) => movement.sync_state === "review")
      .filter((movement) => {
        if (!query) return true;
        return [movement.document, movement.counterparty, movement.counterparty_document, movement.description]
          .some((value) => value?.toLocaleLowerCase("pt-BR").includes(query));
      })
      .sort((a, b) => {
        const dueDateOrder = (a.due_date ?? "9999-12-31").localeCompare(b.due_date ?? "9999-12-31");
        return dueDateOrder || (a.counterparty ?? "").localeCompare(b.counterparty ?? "", "pt-BR");
      });
  }, [data, search]);
  const totalOpen = reviewTitles.reduce(
    (sum, movement) => sum + (movement.open_amount_known === false ? 0 : Number(movement.open_amount) || 0),
    0,
  );
  const unknownOpenCount = reviewTitles.filter((movement) => movement.open_amount_known === false).length;

  return (
    <AppLayout
      title="Títulos em revisão"
      subtitle="Títulos que não constam no último relatório do Bling"
    >
      <section className="space-y-4">
        <div className="rounded-md border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
          <p className="font-medium">Conferência necessária no Bling</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Estes títulos foram preservados para revisão porque não aparecem no relatório mais recente.
            Eles não entram nos totais financeiros nem podem ser usados em ações de cobrança até serem
            conciliados por uma nova importação.
          </p>
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando títulos…</p>
        ) : isError && error instanceof Error && error.message.includes("Entre na área de cobrança") ? (
          <div role="alert" className="space-y-2 rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm">
            <p className="font-medium">Entre para listar os títulos em revisão</p>
            <p className="text-muted-foreground">
              Esta lista contém dados financeiros protegidos. Abra o acesso de cobrança no cabeçalho e
              entre para consultar os títulos da empresa selecionada.
            </p>
            <a href="#billing-access" className="inline-flex font-medium text-primary underline underline-offset-4">
              Ir para o acesso de cobrança
            </a>
          </div>
        ) : isError ? (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar os títulos: {error instanceof Error ? error.message : "erro inesperado"}.
          </p>
        ) : (data ?? []).filter((movement) => movement.sync_state === "review").length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-card p-8 text-center">
            <p className="text-sm font-medium">Nenhum título pendente de revisão.</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Os títulos aparecem aqui quando uma importação conciliada não os encontra no relatório do Bling.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3">
              <div className="text-sm">
                <strong>{reviewTitles.length}</strong> {reviewTitles.length === 1 ? "título" : "títulos"} na lista
                <span className="mx-2 text-muted-foreground">·</span>
                <strong>{formatBRL(totalOpen)}</strong> em saldo conhecido
                {unknownOpenCount > 0 && (
                  <span className="ml-2 text-xs text-muted-foreground">
                    ({unknownOpenCount} sem saldo informado)
                  </span>
                )}
              </div>
              <input
                value={search}
                onChange={(event) => setSearch(event.currentTarget.value)}
                placeholder="Pesquisar documento, cliente ou histórico"
                aria-label="Pesquisar títulos em revisão"
                className="min-w-56 flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm sm:max-w-sm"
              />
            </div>

            {reviewTitles.length === 0 ? (
              <p className="rounded-lg border border-border bg-card p-6 text-center text-sm text-muted-foreground">
                Nenhum título corresponde à pesquisa.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border bg-card">
                <table className="w-full min-w-[850px] text-sm">
                  <thead className="border-b border-border bg-muted/50">
                    <tr>
                      <th className="px-3 py-2 text-left">Documento</th>
                      <th className="px-3 py-2 text-left">Cliente / fornecedor</th>
                      <th className="px-3 py-2 text-left">Tipo</th>
                      <th className="px-3 py-2 text-left">Emissão</th>
                      <th className="px-3 py-2 text-left">Vencimento</th>
                      <th className="px-3 py-2 text-right">Valor</th>
                      <th className="px-3 py-2 text-right">Saldo em aberto</th>
                      <th className="px-3 py-2 text-left">Revisão</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reviewTitles.map((movement) => (
                      <ReviewTitleRow key={movement.id} movement={movement} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </AppLayout>
  );
}

function ReviewTitleRow({ movement }: { movement: Movement }) {
  return (
    <tr className="border-b border-border/60 last:border-0 hover:bg-muted/40">
      <td className="px-3 py-2">{movement.document ?? "—"}</td>
      <td className="max-w-[280px] truncate px-3 py-2" title={movement.counterparty ?? ""}>
        {movement.counterparty ?? "—"}
      </td>
      <td className="px-3 py-2">{movement.type === "RECEITA" ? "A receber" : "A pagar"}</td>
      <td className="whitespace-nowrap px-3 py-2">{formatDate(movement.issue_date) || "—"}</td>
      <td className="whitespace-nowrap px-3 py-2">{formatDate(movement.due_date) || "—"}</td>
      <td className="num whitespace-nowrap px-3 py-2 text-right">{formatBRL(movement.original_amount)}</td>
      <td className="num whitespace-nowrap px-3 py-2 text-right">
        {movement.open_amount_known === false ? "Não informado" : formatBRL(movement.open_amount)}
      </td>
      <td className="px-3 py-2">
        <span className="inline-flex rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-medium text-warning">
          Revisão necessária
        </span>
      </td>
    </tr>
  );
}

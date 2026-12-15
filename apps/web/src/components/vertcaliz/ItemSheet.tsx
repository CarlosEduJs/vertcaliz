import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { getItemBreadcrumb } from "@/lib/domain";
import {
  type Item,
  NIVEL_LABELS,
  PRIORIDADE_CONFIG,
  PRIORIDADE_ORDER,
  type Prioridade,
  STATUS_CONFIG,
  STATUS_ORDER,
  type Status,
} from "@/lib/types";

interface ItemSheetProps {
  item: Item | null;
  allItens: Item[];
  onOpenChange: (open: boolean) => void;
  onSave: (updated: Item) => void;
  onRequestDelete: (item: Item) => void;
}

export function ItemSheet({
  item,
  allItens,
  onOpenChange,
  onSave,
  onRequestDelete,
}: ItemSheetProps) {
  const [titulo, setTitulo] = useState("");
  const [status, setStatus] = useState<Status>("nao_iniciado");
  const [prioridade, setPrioridade] = useState<Prioridade | "none">("none");
  const [peso, setPeso] = useState("");
  const [anotacoes, setAnotacoes] = useState("");

  useEffect(() => {
    if (item) {
      setTitulo(item.titulo);
      setStatus(item.status);
      setPrioridade(item.prioridade ?? "none");
      setPeso(item.peso !== null ? String(item.peso) : "");
      setAnotacoes(item.anotacoes);
    }
  }, [item]);

  const breadcrumb = item ? getItemBreadcrumb(allItens, item.id) : [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    const trimmed = titulo.trim();
    if (!trimmed) return;

    const parsedPeso = peso.trim() === "" ? null : Number(peso.trim().replace(",", "."));
    const normalizedPeso =
      parsedPeso !== null && Number.isFinite(parsedPeso) && parsedPeso > 0 ? parsedPeso : null;

    onSave({
      ...item,
      titulo: trimmed,
      status,
      prioridade: prioridade === "none" ? null : prioridade,
      peso: normalizedPeso,
      anotacoes,
      atualizadoEm: Date.now(),
    });
    onOpenChange(false);
  };

  return (
    <Sheet
      open={item !== null}
      onOpenChange={(open) => {
        if (!open) onOpenChange(false);
      }}
    >
      <SheetContent className="flex flex-col sm:max-w-md">
        {item && (
          <form onSubmit={handleSubmit} className="flex h-full flex-col justify-between gap-4 p-4">
            <div className="flex flex-col gap-4 overflow-y-auto pr-1">
              <SheetHeader className="p-0">
                <div className="flex items-center gap-2">
                  <span className="text-primary text-xs font-semibold tracking-wide uppercase">
                    {NIVEL_LABELS[item.nivel]}
                  </span>
                </div>
                <SheetTitle className="text-base leading-snug">Detalhes do tópico</SheetTitle>
                {breadcrumb.length > 1 && (
                  <SheetDescription className="truncate text-xs">
                    {breadcrumb.slice(0, -1).join(" › ")}
                  </SheetDescription>
                )}
              </SheetHeader>

              <Separator />

              <div className="grid gap-4">
                <div className="grid gap-1.5">
                  <Label htmlFor="item-titulo">Nome do tópico</Label>
                  <Input
                    id="item-titulo"
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label>Situação</Label>
                    <Select
                      value={status}
                      onValueChange={(val) => {
                        if (val) setStatus(val as Status);
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          <span className="flex items-center gap-2">
                            <span
                              className={`size-2 rounded-full ${STATUS_CONFIG[status].dotClass}`}
                            />
                            {STATUS_CONFIG[status].label}
                          </span>
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_ORDER.map((s) => (
                          <SelectItem key={s} value={s}>
                            <span className="flex items-center gap-2">
                              <span
                                className={`size-2 rounded-full ${STATUS_CONFIG[s].dotClass}`}
                              />
                              {STATUS_CONFIG[s].label}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid gap-1.5">
                    <Label>Prioridade</Label>
                    <Select
                      value={prioridade}
                      onValueChange={(val) => {
                        if (val) setPrioridade(val as Prioridade | "none");
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {prioridade === "none" ? (
                            <span className="text-muted-foreground">Sem prioridade</span>
                          ) : (
                            <span className="flex items-center gap-2">
                              <span
                                className={`size-2 rounded-full ${PRIORIDADE_CONFIG[prioridade].dotClass}`}
                              />
                              {PRIORIDADE_CONFIG[prioridade].label}
                            </span>
                          )}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Sem prioridade</SelectItem>
                        {PRIORIDADE_ORDER.map((p) => (
                          <SelectItem key={p} value={p}>
                            <span className="flex items-center gap-2">
                              <span
                                className={`size-2 rounded-full ${PRIORIDADE_CONFIG[p].dotClass}`}
                              />
                              {PRIORIDADE_CONFIG[p].label}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="item-peso">Peso (grau de importância)</Label>
                  <Input
                    id="item-peso"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    placeholder="Padrão 1"
                    value={peso}
                    onChange={(e) => setPeso(e.target.value)}
                  />
                  <p className="text-muted-foreground text-xs">
                    Número positivo usado no progresso ponderado. Vazio equivale a 1.
                  </p>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="item-anotacoes">Anotações de estudo</Label>
                  <Textarea
                    id="item-anotacoes"
                    placeholder="Artigos da lei, súmulas, erros frequentes, links de revisão..."
                    value={anotacoes}
                    onChange={(e) => setAnotacoes(e.target.value)}
                    className="min-h-40 resize-y"
                  />
                </div>
              </div>
            </div>

            <SheetFooter className="flex-row items-center justify-between border-t pt-3 sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => {
                  onOpenChange(false);
                  onRequestDelete(item);
                }}
              >
                <Trash2 className="mr-1.5 size-4" />
                Excluir
              </Button>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={!titulo.trim()}>
                  Salvar
                </Button>
              </div>
            </SheetFooter>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}

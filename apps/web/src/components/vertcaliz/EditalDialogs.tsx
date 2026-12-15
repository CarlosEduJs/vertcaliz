import { FileText } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { parseMarkdownToItems, SAMPLE_MARKDOWN } from "@/lib/markdown";
import type { Edital } from "@/lib/types";

interface EditalFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingEdital: Edital | null;
  onSave: (data: { nome: string; descricao: string }) => void;
}

export function EditalFormDialog({
  open,
  onOpenChange,
  editingEdital,
  onSave,
}: EditalFormDialogProps) {
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");

  useEffect(() => {
    if (open) {
      setNome(editingEdital?.nome ?? "");
      setDescricao(editingEdital?.descricao ?? "");
    }
  }, [open, editingEdital]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nome.trim();
    if (!trimmed) return;
    onSave({ nome: trimmed, descricao: descricao.trim() });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{editingEdital ? "Editar Edital" : "Novo Edital"}</DialogTitle>
            <DialogDescription>
              {editingEdital
                ? "Atualize o nome ou as informações do edital."
                : "Organize as matérias, assuntos e o progresso deste concurso separadamente."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="edital-nome">Nome do edital</Label>
              <Input
                id="edital-nome"
                placeholder="Ex: TRT 7ª Região — Analista Judiciário"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                autoFocus
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="edital-desc">
                Descrição <span className="text-muted-foreground">(opcional)</span>
              </Label>
              <Input
                id="edital-desc"
                placeholder="Banca, cargo, data da prova..."
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!nome.trim()}>
              {editingEdital ? "Salvar alterações" : "Criar edital"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface MarkdownImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editalName: string;
  onImport: (markdown: string) => void;
}

export function MarkdownImportDialog({
  open,
  onOpenChange,
  editalName,
  onImport,
}: MarkdownImportDialogProps) {
  const [text, setText] = useState("");

  useEffect(() => {
    if (open) {
      setText("");
    }
  }, [open]);

  const preview = useMemo(() => parseMarkdownToItems(text, "preview"), [text]);

  const totalDetected = preview.itens.length;
  const withPrioridade = preview.itens.filter((item) => item.prioridade !== null).length;
  const withPeso = preview.itens.filter((item) => item.peso !== null).length;

  const handleImport = () => {
    if (totalDetected === 0) return;
    onImport(text);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="text-primary size-4" />
            Importar conteúdo em massa
          </DialogTitle>
          <DialogDescription>
            Cole o conteúdo programático estruturado para adicionar tudo de uma vez em{" "}
            <span className="text-foreground font-medium">{editalName}</span>.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="bg-muted/40 text-muted-foreground flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <code className="bg-accent text-foreground rounded px-1.5 py-0.5"># Matéria</code>
              <code className="bg-accent text-foreground rounded px-1.5 py-0.5">## Assunto</code>
              <code className="bg-accent text-foreground rounded px-1.5 py-0.5">
                ### Subassunto
              </code>
              <code className="bg-accent text-foreground rounded px-1.5 py-0.5">- Tema</code>
              <code className="bg-accent text-foreground rounded px-1.5 py-0.5">
                [prioridade: alta]
              </code>
              <code className="bg-accent text-foreground rounded px-1.5 py-0.5">[peso: 10]</code>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 gap-1.5 text-xs"
              onClick={() => setText(SAMPLE_MARKDOWN)}
            >
              Ver exemplo preenchido
            </Button>
          </div>

          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              "# Direito Constitucional [prioridade: alta] [peso: 10]\n## Direitos Fundamentais\n### Direitos Individuais\n- Direito à vida\n- Liberdade de expressão [peso: 2]"
            }
            className="max-h-80 min-h-64 border-none font-mono text-xs leading-relaxed"
            autoFocus
          />

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">Detectado:</span>
            <Badge variant="secondary">{preview.counts[1]} Matérias</Badge>
            <Badge variant="secondary">{preview.counts[2]} Assuntos</Badge>
            <Badge variant="secondary">{preview.counts[3]} Subassuntos</Badge>
            <Badge variant="secondary">{preview.counts[4]} Temas</Badge>
            {withPrioridade > 0 && (
              <Badge variant="secondary">{withPrioridade} com prioridade</Badge>
            )}
            {withPeso > 0 && <Badge variant="secondary">{withPeso} com peso</Badge>}
          </div>

          {preview.warnings.length > 0 && (
            <div
              role="alert"
              className="border-destructive/30 bg-destructive/10 text-destructive max-h-28 space-y-1 overflow-y-auto rounded-lg border px-3 py-2 text-xs"
            >
              {preview.warnings.map((warning) => (
                <p key={warning}>{warning}</p>
              ))}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="button" onClick={handleImport} disabled={totalDetected === 0}>
            Importar {totalDetected > 0 ? `(${totalDetected} tópicos)` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export interface DeleteTarget {
  type: "item" | "edital";
  id: string;
  titulo: string;
  descendantCount: number;
}

interface CascadeDeleteDialogProps {
  target: DeleteTarget | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (target: DeleteTarget) => void;
}

export function CascadeDeleteDialog({ target, onOpenChange, onConfirm }: CascadeDeleteDialogProps) {
  const title = target
    ? target.type === "edital"
      ? `Excluir edital "${target.titulo}"?`
      : target.descendantCount > 0
        ? `Excluir "${target.titulo}" e ${target.descendantCount} ${target.descendantCount === 1 ? "subtópico" : "subtópicos"} dentro dele?`
        : `Excluir "${target.titulo}"?`
    : "";

  const description = target
    ? target.type === "edital"
      ? target.descendantCount > 0
        ? `Esta ação é definitiva e apagará o edital e todos os ${target.descendantCount} tópicos cadastrados nele. Não há lixeira.`
        : "Esta ação é definitiva e não pode ser desfeita. Não há lixeira."
      : "A exclusão é definitiva e apaga este tópico e todos os subtópicos dentro dele. Não há lixeira."
    : "";

  return (
    <AlertDialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) onOpenChange(false);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              if (target) onConfirm(target);
              onOpenChange(false);
            }}
          >
            Excluir definitivamente
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

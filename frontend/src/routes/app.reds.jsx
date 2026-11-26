import { createFileRoute } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Library } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/app/reds")({
  component: RedsPage,
});

const resources = [
  {
    title: "Citologia e Biologia Molecular",
    description: "Organização e funcionamento celular, do estudo da célula à biologia molecular.",
    image: "/reds/citologia-biologia-molecular.jpg",
  },
  {
    title: "Ecologia e Dinâmica dos Ecossistemas",
    description: "Um roteiro de estudo sobre ecologia, ecossistemas, biomas e impactos ambientais.",
    image: "/reds/ecologia-dinamica-ecossistemas.jpg",
  },
  {
    title: "Genética, Hereditariedade e Evolução",
    description:
      "Conceitos de genética, transmissão de características e evolução dos seres vivos.",
    image: "/reds/genetica-hereditariedade-evolucao.jpg",
  },
];

function RedsPage() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-10">
      <p className="text-sm font-medium text-primary">Recursos Educacionais Digitais</p>
      <h1 className="mt-2 font-display text-4xl font-semibold">REDs</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">
        Explore os fluxogramas de estudo preparados para apoiar sua jornada em biologia.
      </p>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {resources.map((resource) => (
          <Dialog key={resource.image}>
            <Card className="flex h-full flex-col bg-card/70">
              <CardHeader>
                <BookOpen className="size-6 text-primary" />
                <CardTitle className="pt-3">{resource.title}</CardTitle>
                <p className="text-xs text-primary">Fluxograma de estudo</p>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col items-start">
                <p className="text-sm text-muted-foreground">{resource.description}</p>
                <DialogTrigger asChild>
                  <Button variant="link" className="mt-5 h-auto px-0">
                    Visualizar material <ArrowRight className="size-4" />
                  </Button>
                </DialogTrigger>
              </CardContent>
            </Card>
            <DialogContent className="flex max-h-[90dvh] w-[95vw] max-w-4xl flex-col gap-3 overflow-hidden p-4 sm:p-6">
              <DialogHeader className="pr-8">
                <DialogTitle>{resource.title}</DialogTitle>
                <DialogDescription>
                  Role para explorar o fluxograma. Em telas menores, deslize para os lados.
                </DialogDescription>
              </DialogHeader>
              <div className="min-h-0 overflow-auto rounded-md">
                <img
                  src={resource.image}
                  alt={`Fluxograma de estudo: ${resource.title}`}
                  className="mx-auto h-auto w-full min-w-[600px]"
                />
              </div>
            </DialogContent>
          </Dialog>
        ))}
      </div>

      <div className="mt-8 flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
        <Library className="size-5 shrink-0 text-primary" />
        Os REDs são materiais de consulta produzidos e selecionados pela equipe docente.
      </div>
    </main>
  );
}

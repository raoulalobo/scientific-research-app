import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SearchIcon, DatabaseIcon, FilterIcon, DownloadIcon, BookOpenIcon, BarChart3Icon } from "lucide-react";
import Link from "next/link";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-rose-50">
      {/* Navigation */}
      <nav className="border-b bg-white/80 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-2">
              <BookOpenIcon className="h-8 w-8 text-orange-600" />
              <h1 className="text-2xl font-bold text-gray-900">
                Scientific Research Hub
              </h1>
            </div>
            <div className="flex items-center space-x-4">
              <Link href="/project/new">
                <Button variant="ghost">Nouveau Projet</Button>
              </Link>
              <Link href="/search">
                <Button variant="ghost">Recherche</Button>
              </Link>
              <Link href="/screening">
                <Button variant="ghost">Screening</Button>
              </Link>
              <Link href="/test">
                <Button variant="ghost">Test APIs</Button>
              </Link>
              <Button variant="ghost">Connexion</Button>
              <Button className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600">
                S'inscrire
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-5xl font-bold text-gray-900 mb-6">
            Collectez et analysez la{" "}
            <span className="bg-gradient-to-r from-orange-500 to-rose-500 bg-clip-text text-transparent">
              littérature scientifique
            </span>
          </h2>
          <p className="text-xl text-gray-600 mb-12 max-w-3xl mx-auto">
            Interrogez simultanément PLOS, DOAJ, PubMed, OpenAlex et Crossref. 
            Normalisez, dédoublonnez et effectuez un screening systématique pour vos revues de littérature.
          </p>
          <div className="flex justify-center space-x-4">
            <Link href="/project/new">
              <Button 
                size="lg" 
                className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 px-8"
              >
                Commencer un projet
              </Button>
            </Link>
            <Link href="/test">
              <Button size="lg" variant="outline">
                Voir la démonstration
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 bg-white/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h3 className="text-3xl font-bold text-center text-gray-900 mb-12">
            Workflow complet de recherche bibliographique
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            
            {/* Collecte */}
            <Card className="border-orange-200 hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex items-center space-x-2">
                  <SearchIcon className="h-6 w-6 text-orange-600" />
                  <CardTitle className="text-orange-600">1. Collecte</CardTitle>
                </div>
                <CardDescription>
                  Interrogation simultanée de multiples sources
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-gray-600">
                  <li>• PLOS - Publications en libre accès</li>
                  <li>• DOAJ - Répertoire des revues ouvertes</li>
                  <li>• PubMed - Base biomédicale</li>
                  <li>• OpenAlex - Catalogue scientifique global</li>
                  <li>• Crossref - Métadonnées bibliographiques</li>
                </ul>
                <div className="flex space-x-1 mt-4">
                  <Badge variant="secondary" className="text-xs">API REST</Badge>
                  <Badge variant="secondary" className="text-xs">Cache Redis</Badge>
                </div>
              </CardContent>
            </Card>

            {/* Normalisation */}
            <Card className="border-rose-200 hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex items-center space-x-2">
                  <DatabaseIcon className="h-6 w-6 text-rose-600" />
                  <CardTitle className="text-rose-600">2. Normalisation</CardTitle>
                </div>
                <CardDescription>
                  Schéma commun et dédoublonnage intelligent
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-gray-600">
                  <li>• Conversion vers schéma unifié</li>
                  <li>• Dédoublonnage par DOI/PMID</li>
                  <li>• Enrichissement via Crossref</li>
                  <li>• Métadonnées complétées</li>
                </ul>
                <div className="flex space-x-1 mt-4">
                  <Badge variant="secondary" className="text-xs">PostgreSQL</Badge>
                  <Badge variant="secondary" className="text-xs">Drizzle ORM</Badge>
                </div>
              </CardContent>
            </Card>

            {/* Screening */}
            <Card className="border-orange-200 hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex items-center space-x-2">
                  <FilterIcon className="h-6 w-6 text-orange-600" />
                  <CardTitle className="text-orange-600">3. Screening</CardTitle>
                </div>
                <CardDescription>
                  Sélection systématique selon vos critères
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-gray-600">
                  <li>• Screening par titre</li>
                  <li>• Screening par résumé</li>
                  <li>• Screening texte complet</li>
                  <li>• Critères d'inclusion/exclusion</li>
                </ul>
                <div className="flex space-x-1 mt-4">
                  <Badge variant="secondary" className="text-xs">Interface intuitive</Badge>
                  <Badge variant="secondary" className="text-xs">Suivi progression</Badge>
                </div>
              </CardContent>
            </Card>

            {/* Export */}
            <Card className="border-rose-200 hover:shadow-lg transition-shadow lg:col-start-2">
              <CardHeader>
                <div className="flex items-center space-x-2">
                  <DownloadIcon className="h-6 w-6 text-rose-600" />
                  <CardTitle className="text-rose-600">4. Export</CardTitle>
                </div>
                <CardDescription>
                  Formats adaptés à vos outils de recherche
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-gray-600">
                  <li>• CSV pour analyse statistique</li>
                  <li>• JSONL pour processing</li>
                  <li>• RIS pour Zotero/EndNote</li>
                  <li>• BibTeX pour LaTeX</li>
                </ul>
                <div className="flex space-x-1 mt-4">
                  <Badge variant="secondary" className="text-xs">Multi-formats</Badge>
                  <Badge variant="secondary" className="text-xs">Compatible</Badge>
                </div>
              </CardContent>
            </Card>

            {/* Analytics */}
            <Card className="border-orange-200 hover:shadow-lg transition-shadow lg:col-start-3">
              <CardHeader>
                <div className="flex items-center space-x-2">
                  <BarChart3Icon className="h-6 w-6 text-orange-600" />
                  <CardTitle className="text-orange-600">5. Analytics</CardTitle>
                </div>
                <CardDescription>
                  Visualisations et statistiques de votre revue
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-gray-600">
                  <li>• Timeline des publications</li>
                  <li>• Distribution par journal</li>
                  <li>• Analyse des auteurs</li>
                  <li>• Métriques de screening</li>
                </ul>
                <div className="flex space-x-1 mt-4">
                  <Badge variant="secondary" className="text-xs">Graphiques interactifs</Badge>
                  <Badge variant="secondary" className="text-xs">Rapports PDF</Badge>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-r from-orange-500 to-rose-500">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h3 className="text-4xl font-bold text-white mb-6">
            Prêt à optimiser votre recherche bibliographique ?
          </h3>
          <p className="text-xl text-orange-100 mb-8">
            Rejoignez les chercheurs qui font confiance à notre plateforme pour leurs revues systématiques.
          </p>
          <Button 
            size="lg" 
            className="bg-white text-orange-600 hover:bg-orange-50 px-8"
          >
            Créer mon premier projet
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 bg-gray-900 text-gray-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="flex justify-center items-center space-x-2 mb-4">
              <BookOpenIcon className="h-6 w-6 text-orange-500" />
              <span className="text-white font-bold">Scientific Research Hub</span>
            </div>
            <p className="text-sm">
              © 2024 Scientific Research Hub. Tous droits réservés. 
              Plateforme de recherche bibliographique pour la communauté scientifique.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
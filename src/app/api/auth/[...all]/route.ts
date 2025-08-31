import { auth } from "@/lib/auth";

// Gestionnaire pour toutes les routes d'authentification
export const { GET, POST } = auth.handler;
import { cache } from "react";
import { getFreshCatalog } from "./catalog";

// React cache deduplicates calls made during the same server render request,
// including generateMetadata and the page component.
export const getServerCatalog = cache(() => getFreshCatalog());

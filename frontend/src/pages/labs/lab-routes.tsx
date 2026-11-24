import { Route, Routes } from "react-router-dom";
import LabIndexPage from "@/pages/labs/lab-index-page.tsx";
import LabLandingA from "@/pages/labs/landing-a.tsx";
import LabLandingB from "@/pages/labs/landing-b.tsx";
import LabLandingC from "@/pages/labs/landing-c.tsx";

/**
 * All three prototypes live behind one dev-only entry, so a production build
 * never ships their chunks. `App` imports this module only when DEV is true.
 */
export default function LabRoutes() {
  return (
    <Routes>
      <Route index element={<LabIndexPage />} />
      <Route path="a" element={<LabLandingA />} />
      <Route path="b" element={<LabLandingB />} />
      <Route path="c" element={<LabLandingC />} />
    </Routes>
  );
}

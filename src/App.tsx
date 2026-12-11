import { BrowserRouter, Route, Routes } from "react-router-dom";
import { routes } from "@/config/routes";
import { RootLayout } from "@/layouts/RootLayout";
import { DetectorPage } from "@/pages/DetectorPage";
import { EvaluationPage } from "@/pages/EvaluationPage";
import { HomePage } from "@/pages/HomePage";
import { MethodologyPage } from "@/pages/MethodologyPage";
import { NotFoundPage } from "@/pages/NotFoundPage";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<RootLayout />}>
          <Route index element={<HomePage />} />
          <Route path={routes.detector.path} element={<DetectorPage />} />
          <Route path={routes.methodology.path} element={<MethodologyPage />} />
          <Route path={routes.evaluation.path} element={<EvaluationPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExplorerFailureBench } from "@/components/explorer/dev/ExplorerFailureBench";
import { getExplorerModel, getVehicleBySlug } from "@/lib/data/vehicles";

const isDevelopment = process.env.NODE_ENV === "development";

export const metadata: Metadata = {
  title: isDevelopment ? "3D Explorer failure tests" : "Page not found",
  robots: { index: false, follow: false },
};

/*
  Internal page for testing what the 3D Explorer does when things go wrong.
  It only exists while developing (npm run dev). On the published site this
  address answers "Page not found", and nothing in the site links to it.
*/
export default function ExplorerTestPage() {
  if (!isDevelopment) notFound();

  const vehicle = getVehicleBySlug("mercedes-amg-gt-r");
  const model = vehicle ? getExplorerModel(vehicle) : null;
  if (!model) notFound();

  return (
    <ExplorerFailureBench
      model={{
        name: model.name,
        path: model.path,
        fileBytes: model.fileBytes,
        credit: {
          title: model.credit.title,
          author: model.credit.author,
          license: model.credit.license,
          sourceUrl: model.credit.sourceUrl,
          changes: model.credit.changes,
          shareAlike: model.credit.shareAlike,
        },
        // The model's credit file: real and published, but not a 3D model.
        notAModelPath: model.credit.creditsPath,
      }}
    />
  );
}

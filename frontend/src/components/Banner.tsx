import { bannerUrl } from "../assets";

/** The project banner image, or the plain colored strip when there is none. */
export default function Banner({ project }: { project: { path: string; bannerPath: string | null } }) {
  const url = bannerUrl(project);
  return (
    <div className="h-16 w-full shrink-0 overflow-hidden rounded-lg bg-banner">
      {url && <img src={url} alt="" className="h-full w-full object-cover" />}
    </div>
  );
}

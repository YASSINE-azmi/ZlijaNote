import { bannerUrl } from "../assets";

/** The project banner image, or a slim colored strip when there is none (RFC-0010). */
export default function Banner({ project }: { project: { path: string; bannerPath: string | null } }) {
  const url = bannerUrl(project);
  if (!url) return <div aria-hidden="true" className="h-1.5 w-full shrink-0 rounded-full bg-banner" />;
  return (
    <div className="h-16 w-full shrink-0 overflow-hidden rounded-lg bg-banner">
      <img src={url} alt="" className="h-full w-full object-cover" />
    </div>
  );
}

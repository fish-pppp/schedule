import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "搭子日程",
    short_name: "搭子日程",
    description: "和搭子对齐空闲，一起约行程。",
    start_url: "/",
    display: "standalone",
    background_color: "#ffd42e",
    theme_color: "#ffd42e",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}

import { createElement, type ComponentProps } from "react";

/**
 * Plain <img> for assets that must not go through next/image (SVG logos, static
 * marketing art, ImageResponse/satori output). Renders exactly the same DOM as <img>.
 */
export function RawImg(props: ComponentProps<"img">) {
  return createElement("img", props);
}

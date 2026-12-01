import { ImageResponse } from "next/og";
import { createElement } from "react";

export const dynamic = "force-static";

export function GET() {
  return new ImageResponse(
    createElement(
      "div",
      {
        style: {
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: "100%",
          height: "100%",
          borderRadius: 14,
          background: "#20365f",
          color: "#fff",
          fontSize: 70,
          fontWeight: 700,
        },
      },
      "V",
    ),
    { width: 96, height: 96 },
  );
}

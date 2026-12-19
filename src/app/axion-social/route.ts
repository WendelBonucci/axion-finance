import { ImageResponse } from "next/og";
import { createElement } from "react";

export function GET() {
  return new ImageResponse(
    createElement(
      "div",
      {
        style: {
          display: "flex",
          width: "100%",
          height: "100%",
          background: "#121917",
          color: "#50cf89",
          fontSize: 160,
          alignItems: "center",
          justifyContent: "center",
        },
      },
      "Axion",
    ),
    { width: 1200, height: 630 },
  );
}

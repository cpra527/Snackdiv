"use client";

import * as React from "react";
import { BorderBeam as BaseBorderBeam } from "border-beam";
import type {
  BorderBeamProps,
  BorderBeamSize,
  BorderBeamTheme,
  BorderBeamColorVariant,
} from "border-beam";

export type {
  BorderBeamProps,
  BorderBeamSize,
  BorderBeamTheme,
  BorderBeamColorVariant,
};

/**
 * Royal cobalt blue gradient overrides matching Snackdiv / INTEC brand palette
 * (#1629A8 -> #1C34CA -> #3462FF -> #6B97FF -> #9EC0FF) for BorderBeam.
 */
const BLUE_LINE_BEAM_CSS = `
[data-beam="{id}"][data-active]::after,
[data-beam="{id}"][data-fading]::after {
  background:
    radial-gradient(
      ellipse calc(34px * var(--beam-w-{id})) calc(18px * var(--beam-h-{id})) at calc(var(--beam-x-{id}) * 100%) 100%,
      rgba(219, 234, 254, 0.92) 0%,
      rgba(107, 151, 255, 0.88) 38%,
      rgba(52, 98, 255, 0.6) 68%,
      transparent 100%
    ),
    radial-gradient(ellipse 140px 28px at 25% 100%, rgb(28, 52, 202), transparent),
    radial-gradient(ellipse 180px 30px at 55% 100%, rgb(52, 98, 255), transparent),
    radial-gradient(ellipse 140px 28px at 85% 100%, rgb(107, 151, 255), transparent);
}

[data-beam="{id}"][data-active]::before,
[data-beam="{id}"][data-fading]::before {
  background:
    radial-gradient(
      ellipse calc(68px * var(--beam-w-{id})) calc(20px * var(--beam-h-{id})) at calc(var(--beam-x-{id}) * 100%) 100%,
      rgba(107, 151, 255, 0.42) 0%,
      rgba(52, 98, 255, 0.24) 45%,
      rgba(28, 52, 202, 0.08) 75%,
      transparent 100%
    );
}

[data-beam="{id}"] [data-beam-bloom] {
  background:
    radial-gradient(
      ellipse calc(46px * var(--beam-w-{id})) calc(16px * var(--beam-h-{id})) at calc(var(--beam-x-{id}) * 100%) calc(100% + 2px),
      rgba(219, 234, 254, 0.85) 0%,
      rgba(107, 151, 255, 0.65) 35%,
      rgba(52, 98, 255, 0.28) 68%,
      transparent 100%
    ),
    radial-gradient(
      ellipse calc(72px * var(--beam-w-{id})) calc(22px * var(--beam-h-{id})) at calc(var(--beam-x-{id}) * 100%) calc(100% + 4px),
      rgba(52, 98, 255, 0.36) 0%,
      rgba(28, 52, 202, 0.14) 55%,
      transparent 100%
    );
  filter: blur(7px) brightness(1.15) saturate(1.15);
}
`;

export const BorderBeam = React.forwardRef<HTMLDivElement, BorderBeamProps>(
  function BorderBeam(
    {
      size = "md",
      colorVariant = "ocean",
      staticColors = true,
      hueRange = 0,
      css,
      style,
      ...props
    },
    ref
  ) {
    const isLine = size === "line";
    const resolvedCss = [isLine ? BLUE_LINE_BEAM_CSS : "", css ?? ""]
      .filter(Boolean)
      .join("\n");

    const resolvedStyle: React.CSSProperties = {
      ...(isLine
        ? {}
        : ({ "--beam-hue-base": "-22deg" } as React.CSSProperties)),
      ...style,
    };

    return (
      <BaseBorderBeam
        ref={ref}
        size={size}
        colorVariant={colorVariant}
        staticColors={staticColors}
        hueRange={hueRange}
        css={resolvedCss || undefined}
        style={resolvedStyle}
        {...props}
      />
    );
  }
);

export default BorderBeam;

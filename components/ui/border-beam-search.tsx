"use client";

import * as React from "react";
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
 * Pure black flat wrapper — no glowing borders or radial gradients.
 */
export const BorderBeam = React.forwardRef<HTMLDivElement, BorderBeamProps>(
  function BorderBeam({ children, className, style }, ref) {
    return (
      <div ref={ref} className={className} style={style}>
        {children}
      </div>
    );
  }
);

export default BorderBeam;

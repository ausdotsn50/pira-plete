"use client";

// The routes map itself: MapLibre drawing our tile file in the token colours,
// with the routes on top. Loaded only in the browser, through MapLoader.
import "maplibre-gl/dist/maplibre-gl.css";

import {
  addProtocol,
  AttributionControl,
  Map as MapLibreMap,
  setWorkerUrl,
} from "maplibre-gl";
import { PMTiles, Protocol } from "pmtiles";
import { useEffect, useRef } from "react";

import { mapStyle, TILES_PATH } from "@/lib/map-style";
import type { RouteMapData } from "@/lib/route-map";

import { readMapColours } from "./map-loading";

// Once per page load. pmtiles:// URLs read tiles out of our one file with
// range requests; the worker comes from public/ (scripts/copy-map-worker.mts).
const protocol = new Protocol();
addProtocol("pmtiles", protocol.tile);
setWorkerUrl("/map/maplibre-gl-worker.mjs");

/** Room around the routes: under the back button, and above the sheet's overlap. */
const PADDING = { top: 72, right: 24, bottom: 40, left: 24 };

type MapCanvasProps = {
  data: RouteMapData;
  /** Called if the map can't start or its street map doesn't load. */
  onError: () => void;
};

export default function MapCanvas({ data, onError }: MapCanvasProps) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const origin = window.location.origin;
    const styles = getComputedStyle(document.documentElement);
    const tiles = new PMTiles(origin + TILES_PATH);
    protocol.add(tiles);

    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: element,
        style: mapStyle({
          origin,
          colours: readMapColours((variable) =>
            styles.getPropertyValue(variable),
          ),
          data,
        }),
        bounds: data.bounds,
        fitBoundsOptions: { padding: PADDING },
        attributionControl: false,
        // North stays up, like the list under the map.
        dragRotate: false,
        pitchWithRotate: false,
      });
    } catch {
      // No WebGL, for one.
      onError();
      return;
    }
    map.touchZoomRotate.disableRotation();
    map.addControl(new AttributionControl({ compact: false }), "top-right");

    // Until the first draw, any error means there's no usable map.
    let loaded = false;
    map.once("load", () => (loaded = true));
    map.on("error", () => {
      if (!loaded) onError();
    });

    // Keep the map inside the tile file's box and zooms (decision 0009).
    let removed = false;
    tiles
      .getHeader()
      .then((header) => {
        if (removed) return;
        const box: [number, number, number, number] = [
          header.minLon,
          header.minLat,
          header.maxLon,
          header.maxLat,
        ];
        map.setMinZoom(header.minZoom);
        map.setMaxBounds(box);
        if (!data.bounds) map.fitBounds(box, { padding: PADDING });
      })
      .catch(onError);

    return () => {
      removed = true;
      map.remove();
    };
  }, [data, onError]);

  // maplibre-gl.css makes the map's own element position: relative, so it
  // fills a frame that's positioned here instead.
  return (
    <div className="absolute inset-0">
      <div ref={container} className="size-full" />
    </div>
  );
}

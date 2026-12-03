# Map data for the Collaborations redesign

Source: `world-atlas@2.0.2` land-110m (ISC license, see LICENSE-world-atlas.txt), derived from Natural Earth (public domain). Generated with d3-geo / topojson-client (build time only; no runtime library needed).

- `land-dots-2deg.json`: [lon, lat] centres of a 2° grid that fall on land (use to draw a dot-matrix world in any projection; equirectangular: x = (lon+180)/360*W, y = (90-lat)/180*H).
- `land-dots-naturalearth1-1000x520.json`: same dots already projected to Natural Earth I, viewBox 0 0 1000 520.
- `land-naturalearth1-1000x520.svg`: land outline path in the same projection (fallback / outline).
To project collaborator lat/lng consistently with the NaturalEarth1 files, either use equirectangular for everything, or copy the projection constants (d3.geoNaturalEarth1().fitSize([1000,520], Sphere)).

Projection constants: d3.geoNaturalEarth1() scale=182.78964407016804 translate=[500,260]. Natural Earth I forward formula (lambda, phi in radians): phi2=phi*phi, phi4=phi2*phi2; x = lambda*(0.8707 - 0.131979*phi2 + phi4*(-0.013791 + phi4*(0.003971*phi2 - 0.001529*phi4))); y = phi*(1.007226 + phi2*(0.015085 + phi4*(-0.044475 + 0.028874*phi2 - 0.005916*phi4))); screenX = translateX + scale*x; screenY = translateY - scale*y.

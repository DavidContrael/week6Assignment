// Use a declared Main to avoid assignment to an implicit global in module scope
import Map from "https://js.arcgis.com/4.33/@arcgis/core/Map.js";
import Graphic from "https://js.arcgis.com/4.33/@arcgis/core/Graphic.js";
import GraphicsLayer from "https://js.arcgis.com/4.33/@arcgis/core/layers/GraphicsLayer.js";
import ElevationLayer from "https://js.arcgis.com/4.33/@arcgis/core/layers/ElevationLayer.js";
import WebTileLayer from "https://js.arcgis.com/4.33/@arcgis/core/layers/WebTileLayer.js";
import SceneView from "https://js.arcgis.com/4.33/@arcgis/core/views/SceneView.js";
import MapView from "https://js.arcgis.com/4.33/@arcgis/core/views/MapView.js";

const Main = (async function() {
    console.log('map.js: starting initialization');

        const elevation = new ElevationLayer({
        url: "https://elevation3d.arcgis.com/arcgis/rest/services/WorldElevation3D/Terrain3D/ImageServer"
    });

    
    const osm = new WebTileLayer({
        urlTemplate: "https://{subDomain}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        subDomains: ["a", "b", "c"],
        title: "OpenStreetMap"
    });

    const map = new Map({
        basemap: "hybrid",
        layers: [osm],
        ground: { layers: [elevation] }
    });

    
    let view;
    try {
        view = new SceneView({
            container: "map",
            viewingMode: "global",
            map: map,
            camera: {
                position: { x: -105.503, y: 44.270, z: 5000000, spatialReference: { wkid: 4326 } },
                heading: 0,
                tilt: 30
            },
            popup: { dockEnabled: true, dockOptions: { breakpoint: false } },
            environment: { lighting: { directShadowsEnabled: false } }
        });

        await view.when();
        console.log('map.js: SceneView initialized');
    } catch (sceneErr) {
        console.warn('map.js: SceneView failed, falling back to MapView', sceneErr);
        try {
            view = new MapView({
                container: 'map',
                map: map,
                center: [-105.503, 44.270],
                zoom: 3
            });
            await view.when();
            console.log('map.js: MapView initialized');
        } catch (mapErr) {
            console.error('map.js: MapView failed to initialize', mapErr);
            throw mapErr;
        }
    }

    
    try {
        const graphicsLayer = new GraphicsLayer({
            featureReduction: {
                type: "cluster",
                clusterRadius: "100px",
                popupTemplate: { title: "Cluster summary", content: "This cluster represents {cluster_count} features." },
                labelingInfo: [{
                    deconflictionStrategy: "none",
                    labelExpressionInfo: { expression: "$feature.cluster_count" },
                    symbol: { type: "text", color: "white", font: { weight: "bold", family: "Noto Sans", size: "12px" } }
                }]
            }
        });

        map.add(graphicsLayer);

        if (window.myStuff && Object.keys(window.myStuff).length > 0) {
            for (const [key, value] of Object.entries(window.myStuff)) {
                console.log('map.js: adding', key, value);

                const point = { type: 'point', x: value.coord[0], y: value.coord[1], z: 100000 };

                
                const markerSymbol = (view.type === '3d') ? {
                    type: 'point-3d',
                    symbolLayers: [{ type: 'icon', size: 20, resource: { primitive: 'circle' }, material: { color: 'red' }, outline: { color: 'black', size: 1 } }]
                } : {
                    type: 'simple-marker',
                    style: 'circle',
                    color: 'red',
                    size: '12px',
                    outline: { color: 'black', width: 1 }
                };

                
                const attrs = { key: key, city: value.city, state: value.state };

                const pointGraphic = new Graphic({ geometry: point, symbol: markerSymbol, attributes: attrs, popupTemplate: { title: `${key}: ${value.city}, ${value.state}`, content: `<b>Coordinates:</b> ${value.coord[0]}, ${value.coord[1]}<br><b>Elevation (z):</b> 100,000 m` } });

                graphicsLayer.add(pointGraphic);
            }

            
            if (graphicsLayer.graphics && graphicsLayer.graphics.length > 0) {
                view.goTo(graphicsLayer.graphics).then(() => console.log('map.js: zoomed to graphics')).catch(e => console.warn('map.js: goTo failed', e));
            }

           
            const zoomBtn = document.getElementById('zoomBtn');
            const cityInput = document.getElementById('citySearch');
            if (zoomBtn && cityInput) {
                zoomBtn.addEventListener('click', () => {
                    const q = cityInput.value.trim().toLowerCase();
                    if (!q) return;

                    const found = graphicsLayer.graphics.find(g => {
                        const city = (g.attributes && g.attributes.city) ? g.attributes.city.toLowerCase() : '';
                        const key = (g.attributes && g.attributes.key) ? g.attributes.key.toLowerCase() : '';
                        return city.includes(q) || key.includes(q);
                    });

                    if (found) {
                        view.goTo(found.geometry).then(() => console.log('map.js: zoomed to search result', found));
                        found.popupTemplate ? view.popup.open({ location: found.geometry, features: [found] }) : null;
                    } else {
                        console.log('map.js: no match for', q);
                    }
                });
            } else {
                console.warn('map.js: search UI elements not found');
            }
        } else {
            console.log('map.js: no points found in window.myStuff');
        }
    } catch (err) {
        console.error('map.js: error adding graphics', err);
    }

    return {};
})();

    

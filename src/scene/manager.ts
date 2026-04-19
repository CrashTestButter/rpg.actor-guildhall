// Re-export barrel - all public API preserved for existing imports.
// Implementation lives in the focused modules below.

export type { SceneCharacter, FurnitureItem, SceneLayer, SceneEvent, ConfigRow } from "./types.js";
export { sceneBus, emitChat, emitNpc, emitFlex, emitEncounterPreview, emitFightJoin, emitEncounterCancelled, emitNpcDismiss } from "./bus.js";
export { getSceneCharacters, joinScene, leaveScene, updateSceneCharacterStats } from "./characters.js";
export { getChannelConfig, updateChannelConfig } from "./config.js";
export {
  getLayers, addLayer, updateLayer, deleteLayer, reorderLayers,
  getFurniture, addFurniture, updateFurniture, deleteFurniture,
} from "./furniture.js";
export {
  getLibrary, addLibraryItem, updateLibraryItem, deleteLibraryItem,
  resetLibraryItem, reorderLibrary,
} from "./library.js";

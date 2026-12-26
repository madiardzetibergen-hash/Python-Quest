import theoryRaw from './theory.json';
import practiceRaw from './practice.json';
import assetManifestRaw from './asset_manifest.json';
import type { PracticeDataset, TheoryDataset } from '../engine/types';

export const theoryData = theoryRaw as TheoryDataset;
export const practiceData = practiceRaw as PracticeDataset;
export const assetManifest = assetManifestRaw;

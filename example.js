/**
 * Example usage of Distance Sensitive Hash library.
 * Demonstrates CS-E2LSH and HCS-E2LSH for Euclidean distance estimation.
 */

import {
    encodeE2LSH,
    encodeCSE2LSH,
    encodeHCSE2LSH,
    estimateSimilarity,
    euclideanDistance,
    euclideanSimilarity,
    getBitDepth
} from './index.js';

// Example vectors (high-dimensional feature vectors)
const vectorA = [1.2, 3.4, 2.1, 4.5, 1.8, 2.9, 3.1, 4.2, 1.5, 2.7];
const vectorB = [1.3, 3.2, 2.2, 4.3, 1.9, 2.8, 3.0, 4.1, 1.6, 2.6];
const vectorC = [5.1, 6.2, 7.3, 8.4, 9.5, 10.6, 11.7, 12.8, 13.9, 14.0];

console.log('=== Distance Sensitive Hash Examples ===\n');

// Calculate exact Euclidean distances for comparison
const exactDistanceAB = euclideanDistance(vectorA, vectorB);
const exactDistanceAC = euclideanDistance(vectorA, vectorC);
const exactSimilarityAB = euclideanSimilarity(vectorA, vectorB);
const exactSimilarityAC = euclideanSimilarity(vectorA, vectorC);

console.log('Exact Euclidean distances:');
console.log(`A ↔ B: ${exactDistanceAB.toFixed(4)} (similarity: ${exactSimilarityAB.toFixed(4)})`);
console.log(`A ↔ C: ${exactDistanceAC.toFixed(4)} (similarity: ${exactSimilarityAC.toFixed(4)})`);
console.log('');

// Generate signatures using CS-E2LSH (Count Sketch variant)
console.log('=== CS-E2LSH (Count Sketch) ===');
const signatureA_cs = encodeCSE2LSH(vectorA, 64, 42, 4.0);
const signatureB_cs = encodeCSE2LSH(vectorB, 64, 42, 4.0);
const signatureC_cs = encodeCSE2LSH(vectorC, 64, 42, 4.0);

console.log(`Signature A (CS): ${signatureA_cs.length * 4} bytes, bit depth: ${getBitDepth(signatureA_cs)}`);
console.log(`Signature B (CS): ${signatureB_cs.length * 4} bytes, bit depth: ${getBitDepth(signatureB_cs)}`);
console.log(`Signature C (CS): ${signatureC_cs.length * 4} bytes, bit depth: ${getBitDepth(signatureC_cs)}`);

const estimatedSimilarityAB_cs = estimateSimilarity(signatureA_cs, signatureB_cs);
const estimatedSimilarityAC_cs = estimateSimilarity(signatureA_cs, signatureC_cs);

console.log(`Estimated similarity A ↔ B (CS): ${estimatedSimilarityAB_cs.toFixed(4)}`);
console.log(`Estimated similarity A ↔ C (CS): ${estimatedSimilarityAC_cs.toFixed(4)}`);
console.log(`Error A ↔ B: ${Math.abs(estimatedSimilarityAB_cs - exactSimilarityAB).toFixed(4)}`);
console.log(`Error A ↔ C: ${Math.abs(estimatedSimilarityAC_cs - exactSimilarityAC).toFixed(4)}`);
console.log('');

// Generate signatures using HCS-E2LSH (Higher-Order Count Sketch variant)
console.log('=== HCS-E2LSH (Higher-Order Count Sketch) ===');
const signatureA_hcs = encodeHCSE2LSH(vectorA, 64, 42, 4.0, 2);
const signatureB_hcs = encodeHCSE2LSH(vectorB, 64, 42, 4.0, 2);
const signatureC_hcs = encodeHCSE2LSH(vectorC, 64, 42, 4.0, 2);

console.log(`Signature A (HCS): ${signatureA_hcs.length * 4} bytes, bit depth: ${getBitDepth(signatureA_hcs)}`);
console.log(`Signature B (HCS): ${signatureB_hcs.length * 4} bytes, bit depth: ${getBitDepth(signatureB_hcs)}`);
console.log(`Signature C (HCS): ${signatureC_hcs.length * 4} bytes, bit depth: ${getBitDepth(signatureC_hcs)}`);

const estimatedSimilarityAB_hcs = estimateSimilarity(signatureA_hcs, signatureB_hcs);
const estimatedSimilarityAC_hcs = estimateSimilarity(signatureA_hcs, signatureC_hcs);

console.log(`Estimated similarity A ↔ B (HCS): ${estimatedSimilarityAB_hcs.toFixed(4)}`);
console.log(`Estimated similarity A ↔ C (HCS): ${estimatedSimilarityAC_hcs.toFixed(4)}`);
console.log(`Error A ↔ B: ${Math.abs(estimatedSimilarityAB_hcs - exactSimilarityAB).toFixed(4)}`);
console.log(`Error A ↔ C: ${Math.abs(estimatedSimilarityAC_hcs - exactSimilarityAC).toFixed(4)}`);
console.log('');

// Default encoding function
console.log('=== Default E2LSH Encoding ===');
const signatureA_default = encodeE2LSH(vectorA, 64);
const signatureB_default = encodeE2LSH(vectorB, 64);
const signatureC_default = encodeE2LSH(vectorC, 64);

const estimatedSimilarityAB_default = estimateSimilarity(signatureA_default, signatureB_default);
const estimatedSimilarityAC_default = estimateSimilarity(signatureA_default, signatureC_default);

console.log(`Default estimated similarity A ↔ B: ${estimatedSimilarityAB_default.toFixed(4)}`);
console.log(`Default estimated similarity A ↔ C: ${estimatedSimilarityAC_default.toFixed(4)}`);
console.log('');

// Performance comparison
console.log('=== Performance Comparison ===');
const iterations = 10000;

console.time('Exact Euclidean distance (10k iterations)');
for (let i = 0; i < iterations; i++) {
    euclideanDistance(vectorA, vectorB);
}
console.timeEnd('Exact Euclidean distance (10k iterations)');

console.time('E2LSH similarity estimation (10k iterations)');
for (let i = 0; i < iterations; i++) {
    estimateSimilarity(signatureA_cs, signatureB_cs);
}
console.timeEnd('E2LSH similarity estimation (10k iterations)');

console.log('\n=== Summary ===');
console.log('✅ E2LSH provides fast approximate Euclidean similarity estimation');
console.log('✅ CS-E2LSH is faster for encoding, HCS-E2LSH is more space-efficient');
console.log('✅ Signatures are compact (256 bytes for 64 integers)');
console.log('✅ Exact match counting provides reliable similarity estimates'); 
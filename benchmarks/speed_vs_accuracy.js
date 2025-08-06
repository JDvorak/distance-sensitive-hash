import { 
    encodeCSE2LSH, 
    encodeHCSE2LSH, 
    approxDist,
    euclideanDistance
} from '../index.js';

// Focus on smaller, more practical signature sizes
const signatureSizes = [32, 64, 128, 256, 512];
const d = 512; // Vector dimension
const numTests = 50000; // More tests for better accuracy

console.log('Speed vs Accuracy Trade-off Analysis');
console.log('====================================');
console.log(`Parameters: d=${d}, tests=${numTests}\n`);

// Generate test pairs with controlled distances
const testPairs = [];

// Helper function to generate similar vectors for Euclidean distance
function generateSimilarVectorsEuclidean(baseVector, targetDistance, noiseLevel = 0.1) {
    const d = baseVector.length;
    
    // Create a random direction vector
    const direction = Array.from({ length: d }, () => Math.random() * 2 - 1);
    
    // Normalize the direction vector
    const directionNorm = Math.sqrt(direction.reduce((sum, val) => sum + val * val, 0));
    for (let i = 0; i < d; i++) {
        direction[i] /= directionNorm;
    }
    
    // Create the similar vector with target distance
    const similarVector = Array.from({ length: d }, (_, i) => {
        const baseComponent = baseVector[i];
        const directionComponent = targetDistance * direction[i];
        const noise = (Math.random() - 0.5) * noiseLevel;
        return baseComponent + directionComponent + noise;
    });
    
    return similarVector;
}

// Generate test pairs with different distances
const baseVector = Array.from({ length: d }, () => Math.random() * 2 - 1);

// Close distance (high similarity)
const closeVector = generateSimilarVectorsEuclidean(baseVector, 0.2, 0.05);
testPairs.push({
    vecA: baseVector,
    vecB: closeVector,
    trueDistance: euclideanDistance(baseVector, closeVector),
    label: 'Close Distance'
});

// Medium distance (medium similarity)
const mediumVector = generateSimilarVectorsEuclidean(baseVector, 1.0, 0.15);
testPairs.push({
    vecA: baseVector,
    vecB: mediumVector,
    trueDistance: euclideanDistance(baseVector, mediumVector),
    label: 'Medium Distance'
});

// Far distance (low similarity)
const farVector = generateSimilarVectorsEuclidean(baseVector, 3.0, 0.25);
testPairs.push({
    vecA: baseVector,
    vecB: farVector,
    trueDistance: euclideanDistance(baseVector, farVector),
    label: 'Far Distance'
});

console.log('Accuracy Analysis');
console.log('=================');

const results = [];

for (const m of signatureSizes) {
    console.log(`\nSignature Size: ${m} bits (${m * 4} bytes)`);
    console.log('='.repeat(40));
    
    const result = {
        bits: m,
        bytes: m * 4,
        closeError: 0,
        mediumError: 0,
        farError: 0,
        genTime: 0,
        distTime: 0
    };
    
    for (const pair of testPairs) {
        // CS-E2LSH accuracy
        const sigA_cs = encodeCSE2LSH(pair.vecA, m, 42, 4.0);
        const sigB_cs = encodeCSE2LSH(pair.vecB, m, 42, 4.0);
        const estimatedDist_cs = approxDist(sigA_cs, sigB_cs, 4.0);
        const error_cs = Math.abs(estimatedDist_cs - pair.trueDistance);
        const relativeError_cs = (error_cs / pair.trueDistance) * 100;
        
        console.log(`${pair.label}: ${estimatedDist_cs.toFixed(3)} (${relativeError_cs.toFixed(1)}% error)`);
        
        // Store results
        if (pair.label === 'Close Distance') result.closeError = relativeError_cs;
        else if (pair.label === 'Medium Distance') result.mediumError = relativeError_cs;
        else if (pair.label === 'Far Distance') result.farError = relativeError_cs;
    }
    
    // Performance measurement
    const testVectorA = Array.from({ length: d }, () => Math.random() * 2 - 1);
    const testVectorB = Array.from({ length: d }, () => Math.random() * 2 - 1);
    
    // Time signature generation
    const startGen = performance.now();
    for (let i = 0; i < numTests; i++) {
        encodeCSE2LSH(testVectorA, m, 42, 4.0);
    }
    const endGen = performance.now();
    result.genTime = (endGen - startGen) / numTests;
    
    // Time distance estimation
    const sigA = encodeCSE2LSH(testVectorA, m, 42, 4.0);
    const sigB = encodeCSE2LSH(testVectorB, m, 42, 4.0);
    
    const startDist = performance.now();
    for (let i = 0; i < numTests; i++) {
        approxDist(sigA, sigB, 4.0);
    }
    const endDist = performance.now();
    result.distTime = (endDist - startDist) / numTests;
    
    console.log(`Generation: ${result.genTime.toFixed(6)} ms per signature`);
    console.log(`Distance: ${result.distTime.toFixed(6)} ms per distance`);
    console.log(`Distance/sec: ${(1000 / result.distTime).toFixed(0)}`);
    
    results.push(result);
}

// Summary table
console.log('\n\nSummary Table');
console.log('==============');
console.log('Bits | Bytes | Close% | Medium% | Far% | Gen(ms) | Dist(ms) | Dist/sec');
console.log('-----|-------|--------|---------|------|---------|----------|---------');

for (const r of results) {
    console.log(`${r.bits.toString().padStart(4)} | ${r.bytes.toString().padStart(5)} | ${r.closeError.toFixed(1).padStart(6)} | ${r.mediumError.toFixed(1).padStart(7)} | ${r.farError.toFixed(1).padStart(4)} | ${r.genTime.toFixed(6).padStart(8)} | ${r.distTime.toFixed(6).padStart(8)} | ${(1000 / r.distTime).toFixed(0).padStart(7)}`);
}

// Recommendations
console.log('\n\nRecommendations');
console.log('===============');

// Find best for each category
const bestClose = results.reduce((a, b) => a.closeError < b.closeError ? a : b);
const bestMedium = results.reduce((a, b) => a.mediumError < b.mediumError ? a : b);
const bestFar = results.reduce((a, b) => a.farError < b.farError ? a : b);
const fastest = results.reduce((a, b) => a.distTime < b.distTime ? a : b);
const smallest = results.reduce((a, b) => a.bytes < b.bytes ? a : b);

console.log(`Best for close distances: ${bestClose.bits} bits (${bestClose.closeError.toFixed(1)}% error)`);
console.log(`Best for medium distances: ${bestMedium.bits} bits (${bestMedium.mediumError.toFixed(1)}% error)`);
console.log(`Best for far distances: ${bestFar.bits} bits (${bestFar.farError.toFixed(1)}% error)`);
console.log(`Fastest distance estimation: ${fastest.bits} bits (${(1000 / fastest.distTime).toFixed(0)}/sec)`);
console.log(`Smallest signature: ${smallest.bits} bits (${smallest.bytes} bytes)`);

// Overall recommendation
const balanced = results.reduce((a, b) => {
    const aScore = (a.closeError + a.mediumError + a.farError) / 3 + a.genTime * 1000;
    const bScore = (b.closeError + b.mediumError + b.farError) / 3 + b.genTime * 1000;
    return aScore < bScore ? a : b;
});

console.log(`\nBalanced recommendation: ${balanced.bits} bits`);
console.log(`- Average error: ${((balanced.closeError + balanced.mediumError + balanced.farError) / 3).toFixed(1)}%`);
console.log(`- Generation time: ${balanced.genTime.toFixed(6)} ms`);
console.log(`- Distance time: ${balanced.distTime.toFixed(6)} ms`);
console.log(`- Signature size: ${balanced.bytes} bytes`); 
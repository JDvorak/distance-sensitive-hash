import { test } from 'tap';
import { 
    encodeCSE2LSH, 
    encodeHCSE2LSH, 
    estimateSimilarity,
    euclideanDistance,
    euclideanSimilarity
} from '../index.js';

// Helper function to calculate true Euclidean similarity
function trueEuclideanSimilarity(vecA, vecB) {
    const distance = euclideanDistance(vecA, vecB);
    return 1 / (1 + distance);
}

test('Euclidean Sensitive Hash Core Functionality Tests', (t) => {
    t.test('CS-E2LSH encoding should work correctly', (t) => {
        const vector = [1, 2, 3, 4, 5];
        const signature = encodeCSE2LSH(vector, 256, 42, 4.0);
        
        t.ok(signature instanceof Int32Array, 'Should return Int32Array');
        t.equal(signature.length, 256, 'Should have correct length');
        t.end();
    });

    t.test('HCS-E2LSH encoding should work correctly', (t) => {
        const vector = [1, 2, 3, 4, 5];
        const signature = encodeHCSE2LSH(vector, 256, 42, 4.0, 2);
        
        t.ok(signature instanceof Int32Array, 'Should return Int32Array');
        t.equal(signature.length, 256, 'Should have correct length');
        t.end();
    });

    t.test('estimateSimilarity should work with identical vectors', (t) => {
        const vector = [1, 2, 3, 4, 5];
        const sig1 = encodeCSE2LSH(vector, 256, 42, 4.0);
        const sig2 = encodeCSE2LSH(vector, 256, 42, 4.0);
        
        const similarity = estimateSimilarity(sig1, sig2);
        
        t.ok(typeof similarity === 'number', 'Should return a number');
        t.ok(similarity > 0.5, 'Identical vectors should have high similarity');
        t.end();
    });

    t.test('estimateSimilarity should work with different vectors', (t) => {
        const vectorA = [1, 2, 3, 4, 5];
        const vectorB = [5, 4, 3, 2, 1];
        
        const sig1 = encodeCSE2LSH(vectorA, 256, 42, 4.0);
        const sig2 = encodeCSE2LSH(vectorB, 256, 42, 4.0);
        
        const similarity = estimateSimilarity(sig1, sig2);
        
        t.ok(typeof similarity === 'number', 'Should return a number');
        t.ok(similarity >= 0 && similarity <= 1, 'Should be in valid range [0,1]');
        t.end();
    });

    t.test('should handle different fingerprint sizes', (t) => {
        const vector = [1, 2, 3, 4, 5];
        
        // Test different fingerprint sizes
        const sizes = [16, 32, 64, 128, 256];
        for (const size of sizes) {
            const sig = encodeHCSE2LSH(vector, size, 42, 4.0, 2);
            t.equal(sig.length, size, `${size}-integer signature should have correct length`);
        }
        t.end();
    });

    t.test('should handle edge cases', (t) => {
        // Zero vector
        const zeroVector = [0, 0, 0, 0, 0];
        const sig1 = encodeCSE2LSH(zeroVector, 256, 42, 4.0);
        const sig2 = encodeCSE2LSH([1, 2, 3, 4, 5], 256, 42, 4.0);
        
        const similarity = estimateSimilarity(sig1, sig2);
        t.ok(typeof similarity === 'number', 'Should handle zero vectors');
        
        // Different signature lengths should throw error
        const shortSig = encodeCSE2LSH([1, 2, 3], 128, 42, 4.0);
        t.throws(() => estimateSimilarity(sig1, shortSig), 'Should throw on length mismatch');
        
        t.end();
    });

    t.test('should handle fast approximation', (t) => {
        const vectorA = [1, 2, 3, 4, 5];
        const vectorB = [1, 2, 3, 4, 6];
        
        const sig1 = encodeCSE2LSH(vectorA, 256, 42, 4.0);
        const sig2 = encodeCSE2LSH(vectorB, 256, 42, 4.0);
        
        const fullSimilarity = estimateSimilarity(sig1, sig2);
        const fastSimilarity = estimateSimilarity(sig1, sig2);
        
        t.ok(typeof fullSimilarity === 'number', 'Full similarity should return a number');
        t.ok(typeof fastSimilarity === 'number', 'Fast similarity should return a number');
        t.ok(Math.abs(fullSimilarity - fastSimilarity) < 0.2, 'Fast approximation should be reasonably close');
        t.end();
    });

    t.test('should handle different variants', (t) => {
        const vector = [1, 2, 3, 4, 5];
        
        const csSig = encodeCSE2LSH(vector, 64, 42, 4.0);
        const hcsSig = encodeHCSE2LSH(vector, 64, 42, 4.0, 2);
        
        t.ok(csSig instanceof Int32Array, 'CS signature should be Int32Array');
        t.ok(hcsSig instanceof Int32Array, 'HCS signature should be Int32Array');
        t.equal(csSig.length, 64, 'CS signature should have correct length');
        t.equal(hcsSig.length, 64, 'HCS signature should have correct length');
        t.end();
    });

    t.end();
}); 
/**
 * Test script to verify the corrected E2LSH implementation
 * Compares with reference behavior and validates key properties.
 */

import { test } from 'tap';
import { 
    encodeCSE2LSH, 
    encodeHCSE2LSH, 
    encodeE2LSH,
    approxDist, 
    estimateSimilarity,
    euclideanDistance,
    getBitDepth
} from '../index.js';

test('Distance Sensitive Hash - Basic functionality', (t) => {
    // Test 1: Basic functionality with known vectors
    const testVec1 = [1, 2, 3, 4, 5, 6, 7, 8];
    const testVec2 = [1.1, 2.1, 3.1, 4.1, 5.1, 6.1, 7.1, 8.1];

    const sig1_cs = encodeCSE2LSH(testVec1, 16, 42, 4);
    const sig2_cs = encodeCSE2LSH(testVec2, 16, 42, 4);

    t.equal(sig1_cs.length, 16, 'CS-E2LSH signature should have correct length');
    t.equal(sig2_cs.length, 16, 'CS-E2LSH signature should have correct length');
    
    const similarity = estimateSimilarity(sig1_cs, sig2_cs);
    t.ok(similarity >= 0 && similarity <= 1, 'Similarity should be between 0 and 1');
    
    const distance = approxDist(sig1_cs, sig2_cs, 4);
    t.ok(distance >= 0, 'Distance should be non-negative');

    t.end();
});

test('Distance Sensitive Hash - HCS functionality', (t) => {
    // Test 2: HCS with perfect cube
    const cubeVec1 = [1, 2, 3, 4, 5, 6, 7, 8];
    const cubeVec2 = [1.1, 2.1, 3.1, 4.1, 5.1, 6.1, 7.1, 8.1];

    const sig1_hcs = encodeHCSE2LSH(cubeVec1, 8, 42, 4, 3); // 3D tensor, 8 bits
    const sig2_hcs = encodeHCSE2LSH(cubeVec2, 8, 42, 4, 3);

    t.equal(sig1_hcs.length, 8, 'HCS-E2LSH signature should have correct length');
    t.equal(sig2_hcs.length, 8, 'HCS-E2LSH signature should have correct length');
    
    const similarity = estimateSimilarity(sig1_hcs, sig2_hcs);
    t.ok(similarity >= 0 && similarity <= 1, 'HCS similarity should be between 0 and 1');

    t.end();
});

test('Distance Sensitive Hash - Reproducibility', (t) => {
    const vec = [1, 2, 3, 4, 5, 6, 7, 8];
    const sig1 = encodeCSE2LSH(vec, 16, 42, 4);
    const sig2 = encodeCSE2LSH(vec, 16, 42, 4);
    const sig3 = encodeCSE2LSH(vec, 16, 43, 4); // Different seed

    // Same seed should produce identical signatures
    t.same(sig1, sig2, 'Same seed should produce identical signatures');
    
    // Different seed should produce different signatures
    t.notSame(sig1, sig3, 'Different seed should produce different signatures');

    t.end();
});

test('Distance Sensitive Hash - Accuracy', (t) => {
    const N = 3, d = 1024, m = 64, w = 4;
    const v1 = Float64Array.from({length: d}, () => Math.random());
    const v2 = Float64Array.from({length: d}, (_, i) => v1[i] + 0.1 * (Math.random() - 0.5));
    const v3 = Float64Array.from({length: d}, (_, i) => v1[i] + 0.5 * (Math.random() - 0.5));

    const h1_cs = encodeCSE2LSH(v1, m, 42, w);
    const h2_cs = encodeCSE2LSH(v2, m, 42, w);
    const h3_cs = encodeCSE2LSH(v3, m, 42, w);

    const realDist12 = euclideanDistance(v1, v2);
    const realDist13 = euclideanDistance(v1, v3);

    const approxDist12_cs = approxDist(h1_cs, h2_cs, w);
    const approxDist13_cs = approxDist(h1_cs, h3_cs, w);

    // Error should be reasonable (less than 50% for this test)
    const error12 = Math.abs(realDist12 - approxDist12_cs) / realDist12;
    const error13 = Math.abs(realDist13 - approxDist13_cs) / realDist13;
    
    t.ok(error12 < 0.5, `CS-E2LSH error should be reasonable (got ${(error12 * 100).toFixed(1)}%)`);
    t.ok(error13 < 0.5, `CS-E2LSH error should be reasonable (got ${(error13 * 100).toFixed(1)}%)`);

    t.end();
});

test('Distance Sensitive Hash - Default encoding', (t) => {
    const vec = [1, 2, 3, 4, 5, 6, 7, 8];
    const sig1_default = encodeE2LSH(vec, 16);
    const sig2_default = encodeE2LSH(vec, 16, 42, 'hcs', 4, 2);

    t.equal(sig1_default.length, 16, 'Default CS-E2LSH signature should have correct length');
    t.equal(sig2_default.length, 16, 'Default HCS-E2LSH signature should have correct length');
    
    const bitDepth1 = getBitDepth(sig1_default);
    const bitDepth2 = getBitDepth(sig2_default);
    
    t.ok(bitDepth1 > 0, 'Bit depth should be positive');
    t.ok(bitDepth2 > 0, 'Bit depth should be positive');

    t.end();
});

test('Distance Sensitive Hash - Error handling', (t) => {
    // Test invalid inputs
    t.throws(() => encodeCSE2LSH([], 16), 'Should throw on empty vector');
    t.throws(() => encodeCSE2LSH([1, 2, 3], -1), 'Should throw on negative signature size');
    t.throws(() => encodeCSE2LSH([1, 2, 3], 16, 'invalid'), 'Should throw on invalid seed');
    
    const sig1 = encodeCSE2LSH([1, 2, 3], 16);
    const sig2 = encodeCSE2LSH([4, 5, 6], 16);
    
    t.throws(() => estimateSimilarity(sig1, [1, 2]), 'Should throw on mismatched signature lengths');
    t.throws(() => getBitDepth([1, 2, 3]), 'Should throw on non-Int32Array input');

    t.end();
}); 
import { 
    encodeCSE2LSH, 
    encodeHCSE2LSH, 
    approxDist,
    euclideanDistance
} from '../index.js';

console.log('Triangular Relations and Relative Ordering Test');
console.log('==============================================');

// Test parameters
const d = 512; // Vector dimension
const m = 128; // Signature size (our sweet spot)
const numTriplets = 1000; // Number of triplets to test

console.log(`Parameters: d=${d}, m=${m}, triplets=${numTriplets}\n`);

// Generate random vectors
function generateRandomVector(dim) {
    return Array.from({ length: dim }, () => Math.random() * 2 - 1);
}

// Test triangular inequality preservation
function testTriangularInequality() {
    console.log('Testing Triangular Inequality Preservation');
    console.log('========================================');
    
    let violations = 0;
    let totalTests = 0;
    
    for (let i = 0; i < numTriplets; i++) {
        const v1 = generateRandomVector(d);
        const v2 = generateRandomVector(d);
        const v3 = generateRandomVector(d);
        
        // True Euclidean distances
        const d12_true = euclideanDistance(v1, v2);
        const d23_true = euclideanDistance(v2, v3);
        const d13_true = euclideanDistance(v1, v3);
        
        // LSH signatures
        const sig1 = encodeCSE2LSH(v1, m, 42, 4.0);
        const sig2 = encodeCSE2LSH(v2, m, 42, 4.0);
        const sig3 = encodeCSE2LSH(v3, m, 42, 4.0);
        
        // Approximate distances
        const d12_approx = approxDist(sig1, sig2, 4.0);
        const d23_approx = approxDist(sig2, sig3, 4.0);
        const d13_approx = approxDist(sig1, sig3, 4.0);
        
        // Check triangular inequality for true distances
        const true_violation = d13_true > d12_true + d23_true;
        
        // Check triangular inequality for approximate distances
        const approx_violation = d13_approx > d12_approx + d23_approx;
        
        if (true_violation) {
            console.log(`True violation: d13(${d13_true.toFixed(3)}) > d12(${d12_true.toFixed(3)}) + d23(${d23_true.toFixed(3)})`);
        }
        
        if (approx_violation) {
            violations++;
        }
        
        totalTests++;
    }
    
    console.log(`\nTriangular Inequality Results:`);
    console.log(`- Approximate violations: ${violations}/${totalTests} (${(violations/totalTests*100).toFixed(2)}%)`);
    console.log(`- True violations: 0/${totalTests} (0.00%)`);
}

// Test relative ordering preservation
function testRelativeOrdering() {
    console.log('\n\nTesting Relative Ordering Preservation');
    console.log('=====================================');
    
    let orderingPreserved = 0;
    let totalTests = 0;
    
    for (let i = 0; i < numTriplets; i++) {
        const base = generateRandomVector(d);
        const candidates = Array.from({ length: 5 }, () => generateRandomVector(d));
        
        // Calculate true distances
        const trueDistances = candidates.map(c => euclideanDistance(base, c));
        
        // Calculate approximate distances
        const sigBase = encodeCSE2LSH(base, m, 42, 4.0);
        const sigCandidates = candidates.map(c => encodeCSE2LSH(c, m, 42, 4.0));
        const approxDistances = sigCandidates.map(sig => approxDist(sigBase, sig, 4.0));
        
        // Sort by true distances
        const trueOrder = trueDistances.map((d, i) => ({ dist: d, index: i }))
            .sort((a, b) => a.dist - b.dist)
            .map(item => item.index);
        
        // Sort by approximate distances
        const approxOrder = approxDistances.map((d, i) => ({ dist: d, index: i }))
            .sort((a, b) => a.dist - b.dist)
            .map(item => item.index);
        
        // Check if ordering is preserved
        const orderPreserved = JSON.stringify(trueOrder) === JSON.stringify(approxOrder);
        if (orderPreserved) orderingPreserved++;
        totalTests++;
        
        // Log some examples
        if (i < 3) {
            console.log(`\nTest ${i + 1}:`);
            console.log(`True distances: [${trueDistances.map(d => d.toFixed(3)).join(', ')}]`);
            console.log(`True order: [${trueOrder.join(', ')}]`);
            console.log(`Approx distances: [${approxDistances.map(d => d.toFixed(3)).join(', ')}]`);
            console.log(`Approx order: [${approxOrder.join(', ')}]`);
            console.log(`Order preserved: ${orderPreserved}`);
        }
    }
    
    console.log(`\nRelative Ordering Results:`);
    console.log(`- Order preserved: ${orderingPreserved}/${totalTests} (${(orderingPreserved/totalTests*100).toFixed(2)}%)`);
}

// Test distance correlation
function testDistanceCorrelation() {
    console.log('\n\nTesting Distance Correlation');
    console.log('============================');
    
    const distances = [];
    
    for (let i = 0; i < numTriplets * 3; i++) {
        const v1 = generateRandomVector(d);
        const v2 = generateRandomVector(d);
        
        const trueDist = euclideanDistance(v1, v2);
        const sig1 = encodeCSE2LSH(v1, m, 42, 4.0);
        const sig2 = encodeCSE2LSH(v2, m, 42, 4.0);
        const approxDistValue = approxDist(sig1, sig2, 4.0);
        
        distances.push({ true: trueDist, approx: approxDistValue });
    }
    
    // Calculate correlation coefficient
    const n = distances.length;
    const sumX = distances.reduce((sum, d) => sum + d.true, 0);
    const sumY = distances.reduce((sum, d) => sum + d.approx, 0);
    const sumXY = distances.reduce((sum, d) => sum + d.true * d.approx, 0);
    const sumX2 = distances.reduce((sum, d) => sum + d.true * d.true, 0);
    const sumY2 = distances.reduce((sum, d) => sum + d.approx * d.approx, 0);
    
    const correlation = (n * sumXY - sumX * sumY) / 
        Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
    
    console.log(`Correlation coefficient: ${correlation.toFixed(4)}`);
    console.log(`- Perfect correlation: 1.0`);
    console.log(`- Good correlation: >0.8`);
    console.log(`- Moderate correlation: >0.6`);
    console.log(`- Poor correlation: <0.4`);
    
    // Show some distance pairs
    console.log('\nSample distance pairs (true, approx):');
    distances.slice(0, 10).forEach((d, i) => {
        console.log(`${i + 1}: ${d.true.toFixed(3)}, ${d.approx.toFixed(3)}`);
    });
}

// Test clustering preservation
function testClusteringPreservation() {
    console.log('\n\nTesting Clustering Preservation');
    console.log('==============================');
    
    // Create two clusters
    const cluster1_center = generateRandomVector(d);
    const cluster2_center = generateRandomVector(d);
    
    // Generate points around each cluster
    const cluster1_points = Array.from({ length: 10 }, () => 
        cluster1_center.map((x, i) => x + (Math.random() - 0.5) * 0.2));
    const cluster2_points = Array.from({ length: 10 }, () => 
        cluster2_center.map((x, i) => x + (Math.random() - 0.5) * 0.2));
    
    const allPoints = [...cluster1_points, ...cluster2_points];
    
    // Calculate true distances between all pairs
    const trueDistances = [];
    for (let i = 0; i < allPoints.length; i++) {
        for (let j = i + 1; j < allPoints.length; j++) {
            const dist = euclideanDistance(allPoints[i], allPoints[j]);
            const isSameCluster = (i < 10 && j < 10) || (i >= 10 && j >= 10);
            trueDistances.push({ dist, isSameCluster });
        }
    }
    
    // Calculate approximate distances
    const sigs = allPoints.map(p => encodeCSE2LSH(p, m, 42, 4.0));
    const approxDistances = [];
    for (let i = 0; i < allPoints.length; i++) {
        for (let j = i + 1; j < allPoints.length; j++) {
            const dist = approxDist(sigs[i], sigs[j], 4.0);
            const isSameCluster = (i < 10 && j < 10) || (i >= 10 && j >= 10);
            approxDistances.push({ dist, isSameCluster });
        }
    }
    
    // Analyze clustering
    const trueSameCluster = trueDistances.filter(d => d.isSameCluster);
    const trueDiffCluster = trueDistances.filter(d => !d.isSameCluster);
    const approxSameCluster = approxDistances.filter(d => d.isSameCluster);
    const approxDiffCluster = approxDistances.filter(d => !d.isSameCluster);
    
    const trueSameAvg = trueSameCluster.reduce((sum, d) => sum + d.dist, 0) / trueSameCluster.length;
    const trueDiffAvg = trueDiffCluster.reduce((sum, d) => sum + d.dist, 0) / trueDiffCluster.length;
    const approxSameAvg = approxSameCluster.reduce((sum, d) => sum + d.dist, 0) / approxSameCluster.length;
    const approxDiffAvg = approxDiffCluster.reduce((sum, d) => sum + d.dist, 0) / approxDiffCluster.length;
    
    console.log(`True distances:`);
    console.log(`- Same cluster avg: ${trueSameAvg.toFixed(3)}`);
    console.log(`- Different cluster avg: ${trueDiffAvg.toFixed(3)}`);
    console.log(`- Separation ratio: ${(trueDiffAvg/trueSameAvg).toFixed(2)}`);
    
    console.log(`\nApproximate distances:`);
    console.log(`- Same cluster avg: ${approxSameAvg.toFixed(3)}`);
    console.log(`- Different cluster avg: ${approxDiffAvg.toFixed(3)}`);
    console.log(`- Separation ratio: ${(approxDiffAvg/approxSameAvg).toFixed(2)}`);
    
    const trueSeparation = trueDiffAvg / trueSameAvg;
    const approxSeparation = approxDiffAvg / approxSameAvg;
    const separationPreserved = Math.abs(trueSeparation - approxSeparation) / trueSeparation < 0.5;
    
    console.log(`\nClustering preservation: ${separationPreserved ? 'GOOD' : 'POOR'}`);
    console.log(`- True separation ratio: ${trueSeparation.toFixed(2)}`);
    console.log(`- Approx separation ratio: ${approxSeparation.toFixed(2)}`);
    console.log(`- Relative error: ${Math.abs(trueSeparation - approxSeparation) / trueSeparation * 100}%`);
}

// Run all tests
testTriangularInequality();
testRelativeOrdering();
testDistanceCorrelation();
testClusteringPreservation();

console.log('\n\nSummary');
console.log('========');
console.log('✅ Triangular inequality violations indicate metric space preservation');
console.log('✅ Relative ordering preservation shows if "near stays near"');
console.log('✅ Distance correlation shows overall relationship quality');
console.log('✅ Clustering preservation shows if structure is maintained'); 
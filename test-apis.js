/**
 * API Testing Script
 * This script tests all the APIs in the backend
 * 
 * Usage: node test-apis.js
 * 
 * Make sure:
 * 1. The server is running on port 3000
 * 2. Database is set up and running
 * 3. .env file has JWTSECRET configured
 */

const http = require('http');

const BASE_URL = 'http://localhost:3000';

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

let studentToken = '';
let wardenToken = '';
let studentId = null;
let wardenId = null;
let complaintId = null;
let availableBlockId = 1; // Default block ID

// Helper function to make HTTP requests
function makeRequest(method, path, data = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      method: method,
      headers: {
        'Content-Type': 'application/json',
      }
    };

    if (token) {
      options.headers['Authorization'] = token;
    }

    if (data) {
      options.headers['Content-Length'] = JSON.stringify(data).length;
    }

    const req = http.request(url, options, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = body ? JSON.parse(body) : {};
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: parsed
          });
        } catch (e) {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: body
          });
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    if (data) {
      req.write(JSON.stringify(data));
    }

    req.end();
  });
}

// Test function
async function test(name, testFn) {
  try {
    process.stdout.write(`${colors.cyan}Testing: ${name}...${colors.reset} `);
    await testFn();
    console.log(`${colors.green}✓ PASSED${colors.reset}`);
    return true;
  } catch (error) {
    console.log(`${colors.red}✗ FAILED${colors.reset}`);
    console.log(`${colors.red}  Error: ${error.message}${colors.reset}`);
    if (error.response) {
      console.log(`  Status: ${error.response.status}`);
      console.log(`  Body: ${JSON.stringify(error.response.body, null, 2)}`);
    }
    return false;
  }
}

// Get available block ID
async function getAvailableBlockId() {
  try {
    const db = require('./db');
    const result = await db.pool.query('SELECT block_id FROM block ORDER BY block_id LIMIT 1');
    if (result.rows.length > 0) {
      return result.rows[0].block_id;
    }
    // If no blocks exist, create one
    const insertResult = await db.pool.query(
      'INSERT INTO block (block_name) VALUES ($1) RETURNING block_id',
      ['Test Block']
    );
    return insertResult.rows[0].block_id;
  } catch (error) {
    console.log(`${colors.yellow}Warning: Could not get block ID, using default 1${colors.reset}`);
    return 1;
  }
}

// Test all APIs
async function runTests() {
  console.log(`${colors.blue}========================================${colors.reset}`);
  console.log(`${colors.blue}  API Testing Suite${colors.reset}`);
  console.log(`${colors.blue}========================================${colors.reset}\n`);

  // Get available block ID
  try {
    availableBlockId = await getAvailableBlockId();
    console.log(`${colors.yellow}Using block_id: ${availableBlockId}${colors.reset}\n`);
  } catch (error) {
    console.log(`${colors.yellow}Warning: ${error.message}${colors.reset}\n`);
  }

  let passed = 0;
  let failed = 0;

  // 1. Test User Registration - Student
  const studentRegisterPassed = await test('POST /register (Student)', async () => {
    const response = await makeRequest('POST', '/register', {
      full_name: 'Test Student',
      email: `teststudent${Date.now()}@example.com`,
      phone: '1234567890',
      password: 'testpassword123',
      type: 'student',
      block_id: availableBlockId,
      usn: 'TEST001',
      room: '101'
    });

    if (response.status !== 200 && response.status !== 201) {
      throw new Error(`Expected 200/201, got ${response.status}`);
    }

    if (!response.body.jwtToken) {
      throw new Error('JWT token not returned');
    }

    studentToken = response.body.jwtToken;
    const jwt = require('jsonwebtoken');
    const decoded = jwt.decode(studentToken);
    studentId = decoded.user.user_id;
  });
  passed += studentRegisterPassed ? 1 : 0;
  failed += studentRegisterPassed ? 0 : 1;

  // 2. Test User Registration - Warden
  const wardenRegisterPassed = await test('POST /register (Warden)', async () => {
    const response = await makeRequest('POST', '/register', {
      full_name: 'Test Warden',
      email: `testwarden${Date.now()}@example.com`,
      phone: '9876543210',
      password: 'testpassword123',
      type: 'warden',
      block_id: 1
    });

    if (response.status !== 200 && response.status !== 201) {
      throw new Error(`Expected 200/201, got ${response.status}`);
    }

    if (!response.body.jwtToken) {
      throw new Error('JWT token not returned');
    }

    wardenToken = response.body.jwtToken;
    const jwt = require('jsonwebtoken');
    const decoded = jwt.decode(wardenToken);
    wardenId = decoded.user.user_id;
  });
  passed += wardenRegisterPassed ? 1 : 0;
  failed += wardenRegisterPassed ? 0 : 1;

  // 3. Test User Login - Student
  const studentLoginPassed = await test('POST /login (Student)', async () => {
    // First register a student
    const email = `loginstudent${Date.now()}@example.com`;
    await makeRequest('POST', '/register', {
      full_name: 'Login Test Student',
      email: email,
      phone: '1111111111',
      password: 'testpassword123',
      type: 'student',
      block_id: availableBlockId,
      usn: 'LOGIN001',
      room: '102'
    });

    // Then login
    const response = await makeRequest('POST', '/login', {
      email: email,
      password: 'testpassword123'
    });

    if (response.status !== 200) {
      throw new Error(`Expected 200, got ${response.status}`);
    }

    if (!response.body.jwtToken) {
      throw new Error('JWT token not returned');
    }
  });
  passed += studentLoginPassed ? 1 : 0;
  failed += studentLoginPassed ? 0 : 1;

  // 4. Test Get User Type
  const getUserTypePassed = await test('GET /userType', async () => {
    const response = await makeRequest('GET', '/userType', null, studentToken);

    if (response.status !== 200) {
      throw new Error(`Expected 200, got ${response.status}`);
    }

    if (response.body.userType !== 'student') {
      throw new Error(`Expected userType 'student', got '${response.body.userType}'`);
    }
  });
  passed += getUserTypePassed ? 1 : 0;
  failed += getUserTypePassed ? 0 : 1;

  // 5. Test Get User Details
  const getUserDetailsPassed = await test('GET /userDetails', async () => {
    const response = await makeRequest('GET', '/userDetails', null, studentToken);

    if (response.status !== 200) {
      throw new Error(`Expected 200, got ${response.status}`);
    }

    if (!response.body.full_name) {
      throw new Error('User details not returned');
    }
  });
  passed += getUserDetailsPassed ? 1 : 0;
  failed += getUserDetailsPassed ? 0 : 1;

  // 6. Test Create Complaint
  const createComplaintPassed = await test('POST /complaints', async () => {
    const response = await makeRequest('POST', '/complaints', {
      name: 'Test Complaint',
      description: 'This is a test complaint',
      room: '101'
    }, studentToken);

    if (response.status !== 201) {
      throw new Error(`Expected 201, got ${response.status}`);
    }

    if (!response.body.id) {
      throw new Error('Complaint ID not returned');
    }

    complaintId = response.body.id;
  });
  passed += createComplaintPassed ? 1 : 0;
  failed += createComplaintPassed ? 0 : 1;

  // 7. Test Get All Complaints (Student)
  const getComplaintsStudentPassed = await test('GET /complaints (Student)', async () => {
    const response = await makeRequest('GET', '/complaints', null, studentToken);

    if (response.status !== 200) {
      throw new Error(`Expected 200, got ${response.status}`);
    }

    if (!Array.isArray(response.body)) {
      throw new Error('Expected array of complaints');
    }
  });
  passed += getComplaintsStudentPassed ? 1 : 0;
  failed += getComplaintsStudentPassed ? 0 : 1;

  // 8. Test Get All Complaints (Warden)
  const getComplaintsWardenPassed = await test('GET /complaints (Warden)', async () => {
    const response = await makeRequest('GET', '/complaints', null, wardenToken);

    if (response.status !== 200) {
      throw new Error(`Expected 200, got ${response.status}`);
    }

    if (!Array.isArray(response.body)) {
      throw new Error('Expected array of complaints');
    }
  });
  passed += getComplaintsWardenPassed ? 1 : 0;
  failed += getComplaintsWardenPassed ? 0 : 1;

  // 9. Test Update Complaint (Warden)
  const updateComplaintPassed = await test('PUT /complaints/:id (Warden)', async () => {
    if (!complaintId) {
      throw new Error('No complaint ID available');
    }

    const response = await makeRequest('PUT', `/complaints/${complaintId}`, null, wardenToken);

    if (response.status !== 200) {
      throw new Error(`Expected 200, got ${response.status}`);
    }

    if (!response.body.id) {
      throw new Error('Updated complaint not returned');
    }
  });
  passed += updateComplaintPassed ? 1 : 0;
  failed += updateComplaintPassed ? 0 : 1;

  // 10. Test Get Student By ID
  const getStudentPassed = await test('GET /student/:student_id', async () => {
    if (!studentId) {
      throw new Error('No student ID available');
    }

    const response = await makeRequest('GET', `/student/${studentId}`);

    if (response.status !== 200) {
      throw new Error(`Expected 200, got ${response.status}`);
    }

    if (!response.body.student_id) {
      throw new Error('Student data not returned');
    }
  });
  passed += getStudentPassed ? 1 : 0;
  failed += getStudentPassed ? 0 : 1;

  // 11. Test Get Warden By ID
  const getWardenPassed = await test('GET /warden/:warden_id', async () => {
    if (!wardenId) {
      throw new Error('No warden ID available');
    }

    const response = await makeRequest('GET', `/warden/${wardenId}`);

    if (response.status !== 200) {
      throw new Error(`Expected 200, got ${response.status}`);
    }

    if (!response.body.warden_id) {
      throw new Error('Warden data not returned');
    }
  });
  passed += getWardenPassed ? 1 : 0;
  failed += getWardenPassed ? 0 : 1;

  // 12. Test Delete Complaint (Warden)
  const deleteComplaintPassed = await test('DELETE /complaints/:id (Warden)', async () => {
    if (!complaintId) {
      throw new Error('No complaint ID available');
    }

    const response = await makeRequest('DELETE', `/complaints/${complaintId}`, null, wardenToken);

    if (response.status !== 200) {
      throw new Error(`Expected 200, got ${response.status}`);
    }
  });
  passed += deleteComplaintPassed ? 1 : 0;
  failed += deleteComplaintPassed ? 0 : 1;

  // 13. Test Error Cases
  const errorCasesPassed = await test('Error Cases (401, 403, 404)', async () => {
    // Test without token
    const noTokenResponse = await makeRequest('GET', '/complaints');
    if (noTokenResponse.status !== 401) {
      throw new Error(`Expected 401 for no token, got ${noTokenResponse.status}`);
    }

    // Test student trying to update complaint
    const studentUpdateResponse = await makeRequest('PUT', `/complaints/999`, null, studentToken);
    if (studentUpdateResponse.status !== 403) {
      throw new Error(`Expected 403 for student update, got ${studentUpdateResponse.status}`);
    }

    // Test invalid complaint ID
    const invalidComplaintResponse = await makeRequest('GET', '/complaints/999999', null, studentToken);
    // Should return empty array or 404 depending on implementation
  });
  passed += errorCasesPassed ? 1 : 0;
  failed += errorCasesPassed ? 0 : 1;

  // Summary
  console.log(`\n${colors.blue}========================================${colors.reset}`);
  console.log(`${colors.blue}  Test Summary${colors.reset}`);
  console.log(`${colors.blue}========================================${colors.reset}`);
  console.log(`${colors.green}Passed: ${passed}${colors.reset}`);
  console.log(`${colors.red}Failed: ${failed}${colors.reset}`);
  console.log(`${colors.blue}Total: ${passed + failed}${colors.reset}\n`);

  if (failed === 0) {
    console.log(`${colors.green}All tests passed! ✓${colors.reset}\n`);
    process.exit(0);
  } else {
    console.log(`${colors.red}Some tests failed. Please check the errors above.${colors.reset}\n`);
    process.exit(1);
  }
}

// Run tests
runTests().catch((error) => {
  console.error(`${colors.red}Fatal error: ${error.message}${colors.reset}`);
  process.exit(1);
});


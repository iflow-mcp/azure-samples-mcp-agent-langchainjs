import path from 'node:path';
import dotenv from 'dotenv';

// ------------------------------------------------
// Init config from environment variables
// ------------------------------------------------

const __dirname = path.dirname(new URL(import.meta.url).pathname);

// Env file is located in the root of the repository
dotenv.config({ path: path.join(__dirname, '../../../.env'), quiet: true });

// Use --local option to force MCP server to connect to local Burger API
const localApiUrl = 'http://localhost:7071';

// Check for mock mode (for testing without external API)
const isMockMode = process.env.MCP_MOCK_MODE === 'true' || process.argv.includes('--mock');

export const burgerApiUrl = isMockMode
  ? 'mock'
  : (process.argv[2] === '--local' ? localApiUrl : process.env.BURGER_API_URL || localApiUrl);

export const mockMode = isMockMode;
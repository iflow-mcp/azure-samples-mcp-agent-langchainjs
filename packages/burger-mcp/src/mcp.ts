import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { burgerApiUrl, mockMode } from './config.js';

// Mock data for testing without external API
const mockBurgers = [
  { id: '1', name: 'Classic Cheeseburger', description: 'Juicy beef patty with cheese', price: 9.99 },
  { id: '2', name: 'Bacon Deluxe', description: 'Double beef with crispy bacon', price: 12.99 },
  { id: '3', name: 'Vegan Burger', description: 'Plant-based patty with fresh veggies', price: 10.99 },
];

const mockToppings = [
  { id: '1', name: 'Bacon', category: 'meat', price: 1.50 },
  { id: '2', name: 'Cheese', category: 'dairy', price: 1.00 },
  { id: '3', name: 'Lettuce', category: 'vegetables', price: 0.50 },
];

const mockOrders: any[] = [];
let orderIdCounter = 1;

export function getMcpServer() {
  const server = new McpServer({
    name: 'burger-mcp',
    version: '1.0.0',
  });

  // Get the list of available burgers
  server.registerTool(
    'get_burgers',
    {
      description: 'Get a list of all burgers in the menu',
    },
    async () =>
      createToolResponse(async () => {
        return fetchBurgerApi('/api/burgers');
      }),
  );

  // Get a specific burger by its ID
  server.registerTool(
    'get_burger_by_id',
    {
      description: 'Get a specific burger by its ID',
      inputSchema: z.object({
        id: z.string().describe('ID of the burger to retrieve'),
      }),
    },
    async (args) =>
      createToolResponse(async () => {
        return fetchBurgerApi(`/api/burgers/${args.id}`);
      }),
  );

  // Get the list of available toppings
  server.registerTool(
    'get_toppings',
    {
      description: 'Get a list of all toppings in the menu',
      inputSchema: z.object({
        category: z.string().optional().describe('Category of toppings to filter by (can be empty)'),
      }),
    },
    async (args) =>
      createToolResponse(async () => {
        return fetchBurgerApi(`/api/toppings?category=${args.category ?? ''}`);
      }),
  );

  // Get a specific topping by its ID
  server.registerTool(
    'get_topping_by_id',
    {
      description: 'Get a specific topping by its ID',
      inputSchema: z.object({
        id: z.string().describe('ID of the topping to retrieve'),
      }),
    },
    async (args) =>
      createToolResponse(async () => {
        return fetchBurgerApi(`/api/toppings/${args.id}`);
      }),
  );

  // Get a list of all topping categories
  server.registerTool(
    'get_topping_categories',
    {
      description: 'Get a list of all topping categories',
    },
    async () =>
      createToolResponse(async () => {
        return fetchBurgerApi('/api/toppings/categories');
      }),
  );

  // Get a list of orders in the system
  server.registerTool(
    'get_orders',
    {
      description: 'Get a list of orders in the system',
      inputSchema: z.object({
        userId: z.string().optional().describe('Filter orders by user ID'),
        status: z.string().optional().describe('Filter by order status. Comma-separated list allowed.'),
        last: z.string().optional().describe("Filter orders created in the last X minutes or hours (e.g. '60m', '2h')"),
      }),
    },
    async (args) =>
      createToolResponse(async () => {
        const parameters = new URLSearchParams();
        if (args.userId) parameters.append('userId', args.userId);
        if (args.status) parameters.append('status', args.status);
        if (args.last) parameters.append('last', args.last);
        const query = parameters.toString();
        const url = query ? `/api/orders?${query}` : '/api/orders';
        return fetchBurgerApi(url);
      }),
  );

  // Get a specific order by its ID
  server.registerTool(
    'get_order_by_id',
    {
      description: 'Get a specific order by its ID',
      inputSchema: z.object({
        id: z.string().describe('ID of the order to retrieve'),
      }),
    },
    async (args) =>
      createToolResponse(async () => {
        return fetchBurgerApi(`/api/orders/${args.id}`);
      }),
  );

  // Place order
  server.registerTool(
    'place_order',
    {
      description: 'Place a new order with burgers (requires userId)',
      inputSchema: z.object({
        userId: z.string().describe('ID of the user placing the order'),
        nickname: z.string().optional().describe('Optional nickname for the order (only first 10 chars displayed)'),
        items: z
          .array(
            z.object({
              burgerId: z.string().describe('ID of the burger'),
              quantity: z.number().min(1).describe('Quantity of the burger'),
              extraToppingIds: z.array(z.string()).optional().describe('List of extra topping IDs'),
            }),
          )
          .nonempty()
          .describe('List of items in the order'),
      }),
    },
    async (args) =>
      createToolResponse(async () => {
        return fetchBurgerApi('/api/orders', {
          method: 'POST',
          body: JSON.stringify(args),
        });
      }),
  );

  // Delete order by ID
  server.registerTool(
    'delete_order_by_id',
    {
      description: 'Cancel an order if it has not yet been started (status must be "pending", requires userId)',
      inputSchema: z.object({
        id: z.string().describe('ID of the order to cancel'),
        userId: z.string().describe('ID of the user that placed the order'),
      }),
    },
    async (args) =>
      createToolResponse(async () => {
        return fetchBurgerApi(`/api/orders/${args.id}?userId=${args.userId}`, {
          method: 'DELETE',
        });
      }),
  );

  return server;
}

// Wraps standard fetch to include the base URL and handle errors
async function fetchBurgerApi(url: string, options: RequestInit = {}): Promise<Record<string, any>> {
  if (mockMode) {
    return mockFetchBurgerApi(url, options);
  }

  const fullUrl = new URL(url, burgerApiUrl).toString();
  console.error(`Fetching ${fullUrl}`);
  try {
    const response = await fetch(fullUrl, {
      ...options,
      headers: {
        ...options.headers,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    });
    if (!response.ok) {
      throw new Error(`Error fetching ${fullUrl}: ${response.statusText}`);
    }

    if (response.status === 204) {
      return { result: 'Operation completed successfully. No content returned.' };
    }

    return await response.json();
  } catch (error: any) {
    console.error(`Error fetching ${fullUrl}:`, error);
    throw error;
  }
}

// Mock implementation for testing without external API
async function mockFetchBurgerApi(url: string, options: RequestInit = {}): Promise<Record<string, any>> {
  console.error(`Mock fetching ${url}`);

  // Simulate delay
  await new Promise(resolve => setTimeout(resolve, 100));

  const path = url.replace('mock', '');

  // GET /api/burgers
  if (path === '/api/burgers') {
    return mockBurgers;
  }

  // GET /api/burgers/:id
  if (path.match(/^\/api\/burgers\/\d+$/)) {
    const id = path.split('/').pop();
    const burger = mockBurgers.find(b => b.id === id);
    if (!burger) throw new Error(`Burger with id ${id} not found`);
    return burger;
  }

  // GET /api/toppings
  if (path.startsWith('/api/toppings')) {
    const urlObj = new URL(path, 'http://localhost');
    const category = urlObj.searchParams.get('category');
    const filtered = category
      ? mockToppings.filter(t => t.category === category)
      : mockToppings;
    return filtered;
  }

  // GET /api/toppings/:id
  if (path.match(/^\/api\/toppings\/\d+$/)) {
    const id = path.split('/').pop();
    const topping = mockToppings.find(t => t.id === id);
    if (!topping) throw new Error(`Topping with id ${id} not found`);
    return topping;
  }

  // GET /api/toppings/categories
  if (path === '/api/toppings/categories') {
    const categories = [...new Set(mockToppings.map(t => t.category))];
    return categories;
  }

  // GET /api/orders
  if (path.startsWith('/api/orders')) {
    const urlObj = new URL(path, 'http://localhost');
    const userId = urlObj.searchParams.get('userId');
    const status = urlObj.searchParams.get('status');
    let filtered = [...mockOrders];
    if (userId) filtered = filtered.filter(o => o.userId === userId);
    if (status) filtered = filtered.filter(o => o.status === status);
    return filtered;
  }

  // GET /api/orders/:id
  if (path.match(/^\/api\/orders\/\d+$/)) {
    const id = path.split('/').pop();
    const order = mockOrders.find(o => o.id === id);
    if (!order) throw new Error(`Order with id ${id} not found`);
    return order;
  }

  // POST /api/orders
  if (path === '/api/orders' && options.method === 'POST') {
    const body = JSON.parse(options.body as string);
    const order = {
      id: String(orderIdCounter++),
      ...body,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    mockOrders.push(order);
    return order;
  }

  // DELETE /api/orders/:id
  if (path.match(/^\/api\/orders\/\d+/) && options.method === 'DELETE') {
    const urlObj = new URL(path, 'http://localhost');
    const id = path.split('/')[3];
    const userId = urlObj.searchParams.get('userId');
    const orderIndex = mockOrders.findIndex(o => o.id === id);
    if (orderIndex === -1) throw new Error(`Order with id ${id} not found`);
    if (mockOrders[orderIndex].userId !== userId) throw new Error('Unauthorized');
    if (mockOrders[orderIndex].status !== 'pending') throw new Error('Order cannot be cancelled');
    mockOrders.splice(orderIndex, 1);
    return { result: 'Order cancelled successfully' };
  }

  throw new Error(`Unknown endpoint: ${path}`);
}

// Helper to create MCP tool responses with error handling
async function createToolResponse(handler: () => Promise<Record<string, any>>) {
  try {
    const result = await handler();
    return {
      structuredContent: { result },
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify(result),
        },
      ],
    };
  } catch (error: any) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('Error executing MCP tool:', errorMessage);
    return {
      content: [
        {
          type: 'text' as const,
          text: `Error: ${errorMessage}`,
        },
      ],
      isError: true,
    };
  }
}
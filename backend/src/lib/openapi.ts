export const openApiSpec = {
  openapi: '3.0.0',
  info: {
    title: 'Pratik Kolambkar Portfolio API',
    version: '1.0.0',
    description: 'API documentation for Pratik Kolambkar Personal Portfolio Platform',
  },
  servers: [
    {
      url: '/api/v1',
      description: 'API v1',
    },
  ],
  paths: {
    '/health': {
      get: {
        summary: 'Health check',
        tags: ['System'],
        responses: { 200: { description: 'API is healthy' } },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Admin login',
        tags: ['Auth'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  email: { type: 'string', example: 'kolambkarpratik05@gmail.com' },
                  password: { type: 'string', example: '••••••••' },
                },
                required: ['email', 'password'],
              },
            },
          },
        },
        responses: { 200: { description: 'Authenticated successfully' } },
      },
    },
    '/auth/refresh': {
      post: {
        summary: 'Rotate refresh token',
        tags: ['Auth'],
        responses: { 200: { description: 'Token refreshed' } },
      },
    },
    '/auth/logout': {
      post: {
        summary: 'Log out admin session',
        tags: ['Auth'],
        responses: { 200: { description: 'Logged out' } },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Current admin profile',
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Admin details' } },
      },
    },
    '/profile': {
      get: {
        summary: 'Public portfolio owner profile',
        tags: ['Public'],
        responses: { 200: { description: 'Profile details' } },
      },
    },
    '/social-links': {
      get: {
        summary: 'Social media links',
        tags: ['Public'],
        responses: { 200: { description: 'Social links list' } },
      },
    },
    '/projects': {
      get: {
        summary: 'List published projects',
        tags: ['Public'],
        parameters: [
          { name: 'tag', in: 'query', schema: { type: 'string' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'pageSize', in: 'query', schema: { type: 'integer', default: 12 } },
        ],
        responses: { 200: { description: 'Projects list' } },
      },
    },
    '/projects/{slug}': {
      get: {
        summary: 'Get project by slug',
        tags: ['Public'],
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Project case study' } },
      },
    },
    '/projects/{slug}/view': {
      post: {
        summary: 'Increment view counter for a project',
        tags: ['Public'],
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'View count updated' } },
      },
    },
    '/skill-categories': {
      get: {
        summary: 'Skill categories and skills',
        tags: ['Public'],
        responses: { 200: { description: 'Grouped skills' } },
      },
    },
    '/experience': {
      get: {
        summary: 'Work experience timeline',
        tags: ['Public'],
        responses: { 200: { description: 'Experience records' } },
      },
    },
    '/education': {
      get: {
        summary: 'Education timeline',
        tags: ['Public'],
        responses: { 200: { description: 'Education records' } },
      },
    },
    '/certifications': {
      get: {
        summary: 'Certifications',
        tags: ['Public'],
        responses: { 200: { description: 'Certifications list' } },
      },
    },
    '/blog-posts': {
      get: {
        summary: 'Published blog posts',
        tags: ['Public'],
        responses: { 200: { description: 'Blog posts list' } },
      },
    },
    '/site-settings': {
      get: {
        summary: 'Public site settings',
        tags: ['Public'],
        responses: { 200: { description: 'Site settings' } },
      },
    },
    '/contact': {
      post: {
        summary: 'Submit contact message',
        tags: ['Public'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  email: { type: 'string' },
                  message: { type: 'string' },
                  website: { type: 'string', description: 'Honeypot field (leave blank)' },
                },
                required: ['name', 'email', 'message'],
              },
            },
          },
        },
        responses: { 201: { description: 'Message received' } },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
};

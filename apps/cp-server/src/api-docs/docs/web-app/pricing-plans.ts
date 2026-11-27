/**
 * @swagger
 * /pricing-plans:
 *   get:
 *     tags: [Pricing Plans]
 *     summary: List public general pricing plans
 *     parameters:
 *       - { in: query, name: search, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer } }
 *       - { in: query, name: limit, schema: { type: integer } }
 *       - { in: query, name: isDefaultPlan, schema: { type: string, enum: ['true', 'false'] } }
 *       - { in: query, name: sortKey, schema: { type: string, enum: [name, createdAt, description, key] } }
 *       - { in: query, name: sortDir, schema: { type: string, enum: [asc, desc] } }
 *     responses:
 *       200:
 *         description: General pricing plans retrieved
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/GetPricingPlansRS'
 */

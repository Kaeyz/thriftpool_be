/**
 * @swagger
 * /pricing-plans:
 *   get:
 *     tags: [Pricing Plans]
 *     summary: List pricing plans (requires view pricing plans permission)
 *     security:
 *       - AuthToken: []
 *     parameters:
 *       - { in: query, name: search, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer } }
 *       - { in: query, name: limit, schema: { type: integer } }
 *       - { in: query, name: type, schema: { type: string, enum: [general, custom] } }
 *       - { in: query, name: isDefaultPlan, schema: { type: string, enum: ['true', 'false'] } }
 *       - { in: query, name: sortKey, schema: { type: string, enum: [name, createdAt, description, key] } }
 *       - { in: query, name: sortDir, schema: { type: string, enum: [asc, desc] } }
 *     responses:
 *       200:
 *         description: Pricing plans retrieved
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/GetPricingPlansRS'
 *   post:
 *     tags: [Pricing Plans]
 *     summary: Create a pricing plan (requires manage pricing plans permission)
 *     description: Set features.noOfWallets to control the maximum number of community wallets; the default is 1.
 *     security:
 *       - AuthToken: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PricingPlanInput'
 *     responses:
 *       200:
 *         description: Pricing plan created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PricingPlanRS'
 * /pricing-plans/feature-options:
 *   get:
 *     tags: [Pricing Plans]
 *     summary: Get the configurable pricing plan features
 *     security:
 *       - AuthToken: []
 *     responses:
 *       200:
 *         description: Pricing plan feature options retrieved
 * /pricing-plans/{id}:
 *   parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       schema: { type: string }
 *   put:
 *     tags: [Pricing Plans]
 *     summary: Update a pricing plan (requires manage pricing plans permission)
 *     security:
 *       - AuthToken: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PricingPlanInput'
 *     responses:
 *       200:
 *         description: Pricing plan updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PricingPlanRS'
 *   delete:
 *     tags: [Pricing Plans]
 *     summary: Delete a non-default pricing plan (requires manage pricing plans permission)
 *     security:
 *       - AuthToken: []
 *     responses:
 *       200:
 *         description: Pricing plan deleted
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HttpRes'
 * /pricing-plans/{id}/set-default:
 *   get:
 *     tags: [Pricing Plans]
 *     summary: Make a pricing plan the default (requires manage pricing plans permission)
 *     security:
 *       - AuthToken: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Default pricing plan updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PricingPlanRS'
 */

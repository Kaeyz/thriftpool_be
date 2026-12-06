/**
 * @swagger
 * tags:
 *   name: Invoices
 *   description: API endpoints for invoices
 */

/**
 * @swagger
 * /invoices/me:
 *   get:
 *     summary: Get the current member's invoices
 *     tags: [Invoices]
 *     security:
 *       - AuthToken: []
 *       - CommunityKey: []
 *     parameters:
 *       - in: query
 *         name: poolId
 *         type: string
 *       - in: query
 *         name: poolSlotId
 *         type: string
 *       - in: query
 *         name: type
 *         type: string
 *         enum: [pool]
 *       - in: query
 *         name: status
 *         type: string
 *       - in: query
 *         name: turnNumber
 *         type: number
 *       - in: query
 *         name: page
 *         type: number
 *       - in: query
 *         name: limit
 *         type: number
 *       - in: query
 *         name: sortKey
 *         type: string
 *         example: createdAt|dueDate|issuedAt
 *       - in: query
 *         name: sortDir
 *         type: string
 *         example: asc|desc
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               $ref: '#/components/schemas/Invoices'
 */

/**
 * @swagger
 * /invoices:
 *   get:
 *     summary: Get invoices in the current community
 *     tags: [Invoices]
 *     security:
 *       - AuthToken: []
 *       - CommunityKey: []
 *     parameters:
 *       - in: query
 *         name: poolId
 *         type: string
 *       - in: query
 *         name: poolSlotId
 *         type: string
 *       - in: query
 *         name: type
 *         type: string
 *         enum: [pool]
 *       - in: query
 *         name: status
 *         type: string
 *       - in: query
 *         name: turnNumber
 *         type: number
 *       - in: query
 *         name: page
 *         type: number
 *       - in: query
 *         name: limit
 *         type: number
 *       - in: query
 *         name: sortKey
 *         type: string
 *         example: createdAt|dueDate|issuedAt
 *       - in: query
 *         name: sortDir
 *         type: string
 *         example: asc|desc
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               $ref: '#/components/schemas/Invoices'
 */

/**
 * @swagger
 * /invoices/{id}:
 *   get:
 *     summary: Get a single invoice
 *     tags: [Invoices]
 *     security:
 *       - AuthToken: []
 *       - CommunityKey: []
 *     parameters:
 *       - in: path
 *         name: id
 *         type: string
 *         required: true
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               $ref: '#/components/schemas/Invoice'
 */

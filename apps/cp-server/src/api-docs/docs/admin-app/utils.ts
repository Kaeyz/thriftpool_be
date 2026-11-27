/**
 * @swagger
 * /utils/schema:
 *   get:
 *     tags: [Utils]
 *     summary: Get admin API schemas
 *     responses:
 *       200:
 *         description: Schemas retrieved
 */

/**
 * @swagger
 * /utils/currencies:
 *   get:
 *     tags: [Utils]
 *     summary: Get currencies
 *     responses:
 *       200:
 *         description: Currencies retrieved
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Currencies'
 */

/**
 * @swagger
 * /utils/upload:
 *   get:
 *     tags: [Utils]
 *     summary: Get admin upload configuration
 *     responses:
 *       200:
 *         description: Upload configuration retrieved
 *   post:
 *     tags: [Utils]
 *     summary: Upload the authenticated admin's profile file
 *     security:
 *       - AuthToken: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [entityName, useCase, entityId, file]
 *             properties:
 *               entityName: { type: string, enum: [user] }
 *               useCase: { type: string, enum: [profile] }
 *               entityId: { type: string }
 *               file: { type: string, format: binary }
 *     responses:
 *       200:
 *         description: File uploaded
 */

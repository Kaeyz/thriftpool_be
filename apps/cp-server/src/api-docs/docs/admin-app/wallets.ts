/**
 * @swagger
 * /wallets/platform:
 *   get:
 *     tags: [Wallets]
 *     summary: List platform wallets
 *     description: Requires the View Wallets permission.
 *     security:
 *       - AuthToken: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer } }
 *       - { in: query, name: limit, schema: { type: integer } }
 *       - { in: query, name: currency, schema: { type: string, enum: [NGN, USD, EUR, GBP] } }
 *       - { in: query, name: status, schema: { type: string, enum: [active, frozen, closed] } }
 *       - { in: query, name: ref, schema: { type: string } }
 *       - { in: query, name: search, description: Case-insensitive partial match on wallet reference or KYC value, schema: { type: string } }
 *       - { in: query, name: sortKey, schema: { type: string, enum: [createdAt, currency, status] } }
 *       - { in: query, name: sortDir, schema: { type: string, enum: [asc, desc] } }
 *     responses:
 *       200:
 *         description: Paginated platform wallets
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Wallets'
 * /wallets:
 *   get:
 *     tags: [Wallets]
 *     summary: List all wallets
 *     description: Requires the View Wallets permission.
 *     security:
 *       - AuthToken: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer } }
 *       - { in: query, name: limit, schema: { type: integer } }
 *       - { in: query, name: type, schema: { type: string, enum: [user, community, platform] } }
 *       - { in: query, name: userId, schema: { type: string } }
 *       - { in: query, name: communityId, schema: { type: string } }
 *       - { in: query, name: currency, schema: { type: string, enum: [NGN, USD, EUR, GBP] } }
 *       - { in: query, name: status, schema: { type: string, enum: [active, frozen, closed] } }
 *       - { in: query, name: ref, schema: { type: string } }
 *       - { in: query, name: search, description: Case-insensitive partial match on wallet reference or KYC value, schema: { type: string } }
 *       - { in: query, name: sortKey, schema: { type: string, enum: [createdAt, currency, status] } }
 *       - { in: query, name: sortDir, schema: { type: string, enum: [asc, desc] } }
 *     responses:
 *       200:
 *         description: Paginated wallets
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Wallets'
 */

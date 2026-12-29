/**
 * @swagger
 * /wallets/user:
 *   get:
 *     tags: [Wallets]
 *     summary: List the current user's wallets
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
 *         description: Paginated personal wallets
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Wallets'
 *   post:
 *     tags: [Wallets]
 *     summary: Create a wallet for the current user
 *     description: Each user can have one wallet per currency. The currency must be enabled for user wallets by the platform.
 *     security:
 *       - AuthToken: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UserWalletInput'
 *     responses:
 *       200:
 *         description: User wallet created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserWallet'
 *       400:
 *         description: Currency not enabled or wallet already exists
 *       401:
 *         description: Authentication required
 *       422:
 *         description: Invalid input
 * /wallets/community:
 *   get:
 *     tags: [Wallets]
 *     summary: List wallets for the current community
 *     description: Available to the community owner. Results are restricted to the selected community.
 *     security:
 *       - AuthToken: []
 *         CommunityKey: []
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
 *         description: Paginated community wallets
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Wallets'
 *   post:
 *     tags: [Wallets]
 *     summary: Create a wallet for the current community
 *     description: Only the community owner can create a wallet. Its currency must be supported by the community. Each community can have one wallet per currency, subject to its plan's wallet limit (one on the free plan).
 *     security:
 *       - AuthToken: []
 *         CommunityKey: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CommunityWalletInput'
 *     responses:
 *       200:
 *         description: Community wallet created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CommunityWallet'
 *       400:
 *         description: Unsupported currency, wallet already exists, or plan wallet limit reached
 *       403:
 *         description: Not authorized
 *       422:
 *         description: Invalid input
 */

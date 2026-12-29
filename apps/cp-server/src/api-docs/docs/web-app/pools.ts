/**
 * @swagger
 * tags:
 *   name: Pools
 *   description: API endpoints for Pools
 */

/**
 * @swagger
 * /pools/me:
 *   get:
 *     summary: Get the logged-in user's pools across communities
 *     tags: [Pools]
 *     security:
 *       - AuthToken: []
 *     parameters:
 *       - name: communityId
 *         in: query
 *         type: string
 *         description: Optionally restrict results to this community.
 *       - name: search
 *         in: query
 *         type: string
 *       - in: query
 *         name: limit
 *         type: number
 *       - in: query
 *         name: page
 *         type: number
 *       - in: query
 *         name: sortKey
 *         type: string
 *         example: name|key|createdAt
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
 *               $ref: '#/components/schemas/Pools'
 */

/**
 * @swagger
 * /pools:
 *   get:
 *     summary: Get pools in the current community
 *     description: Owners and admins can see all pools; members can see only their own. The community is selected by the community-key header.
 *     tags: [Pools]
 *     security:
 *       - AuthToken: []
 *       - CommunityKey: []
 *     parameters:
 *       - in: query
 *         name: memberId
 *         type: string
 *       - in: query
 *         name: search
 *         type: string
 *       - in: query
 *         name: status
 *         type: string
 *         enum: [initiated, ongoing, completed]
 *       - in: query
 *         name: paymentInterval
 *         type: string
 *         enum: [monthly, weekly]
 *       - in: query
 *         name: paymentMode
 *         type: string
 *         enum: [direct_payment, via_pool_account]
 *       - in: query
 *         name: page
 *         type: number
 *       - in: query
 *         name: limit
 *         type: number
 *       - in: query
 *         name: sortKey
 *         type: string
 *         enum: [name, amount, createdAt]
 *       - in: query
 *         name: sortDir
 *         type: string
 *         enum: [asc, desc]
 *     responses:
 *       200:
 *         description: Paginated community pools
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Pools'
 *   post:
 *     summary: Create a new pool
 *     description: The currency must be supported by the community.
 *     tags: [Pools]
 *     security:
 *       - AuthToken: []
 *       - CommunityKey: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             $ref: '#/components/schemas/PoolInput'
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               $ref: '#/components/schemas/Pool'
 *   delete:
 *     summary: Delete an initiated pool
 *     tags: [Pools]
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
 */

/**
 * @swagger
 * /pools/{id}:
 *   get:
 *     summary: Get a pool by ID
 *     tags: [Pools]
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
 *               $ref: '#/components/schemas/Pool'
 *   put:
 *     summary: Update an initiated pool
 *     description: Pool currency cannot be changed after creation.
 *     tags: [Pools]
 *     security:
 *       - AuthToken: []
 *       - CommunityKey: []
 *     parameters:
 *       - in: path
 *         name: id
 *         type: string
 *         required: true
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             $ref: '#/components/schemas/PoolInput'
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               $ref: '#/components/schemas/Pool'
 */

/**
 * @swagger
 * /pools/{id}/start-next:
 *   post:
 *     summary: Complete the active slot and start the next pool turn
 *     description: Only the pool owner can advance. All invoices for the active turn must be fully remitted. The pool is completed after its final slot.
 *     tags: [Pools]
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
 *         description: Pool turn advanced or pool completed
 */

/**
 * @swagger
 * /pools/{id}/start:
 *   post:
 *     summary: Start an initiated pool
 *     tags: [Pools]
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
 *               $ref: '#/components/schemas/Pool'
 */

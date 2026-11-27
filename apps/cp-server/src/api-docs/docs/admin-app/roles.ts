/**
 * @swagger
 * /roles/permissions:
 *   get:
 *     tags: [Roles]
 *     summary: List available admin permissions
 *     security:
 *       - AuthToken: []
 *     responses:
 *       200:
 *         description: Permissions retrieved
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PermissionsRS'
 */

/**
 * @swagger
 * /roles:
 *   get:
 *     tags: [Roles]
 *     summary: List roles
 *     security:
 *       - AuthToken: []
 *     parameters:
 *       - { in: query, name: search, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer } }
 *       - { in: query, name: limit, schema: { type: integer } }
 *       - { in: query, name: type, schema: { type: string, enum: [default, custom] } }
 *       - { in: query, name: sortKey, schema: { type: string, enum: [name, createdAt] } }
 *       - { in: query, name: sortDir, schema: { type: string, enum: [asc, desc] } }
 *     responses:
 *       200:
 *         description: Roles retrieved
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/GetRolesRS'
 *   post:
 *     tags: [Roles]
 *     summary: Create a custom role
 *     security:
 *       - AuthToken: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RoleInput'
 *     responses:
 *       200:
 *         description: Role created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/RoleRS'
 */

/**
 * @swagger
 * /roles/{id}:
 *   parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       schema: { type: string }
 *   put:
 *     tags: [Roles]
 *     summary: Update a custom role
 *     security:
 *       - AuthToken: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RoleInput'
 *     responses:
 *       200:
 *         description: Role updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/RoleRS'
 *   delete:
 *     tags: [Roles]
 *     summary: Delete a custom role
 *     security:
 *       - AuthToken: []
 *     responses:
 *       200:
 *         description: Role deleted
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HttpRes'
 */

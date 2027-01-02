/**
 * @swagger
 * /users/notification-preference:
 *   put:
 *     tags: [Users]
 *     summary: Update my notification preferences
 *     security:
 *       - AuthToken: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateMyNotificationPreferenceInput'
 *     responses:
 *       200:
 *         description: Preferences updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 */

/**
 * @swagger
 * /users/verify-account:
 *   put:
 *     tags: [Users]
 *     summary: Request verification for my account
 *     security:
 *       - AuthToken: []
 *     responses:
 *       200:
 *         description: Verification requested
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HttpRes'
 */

/**
 * @swagger
 * /users/password:
 *   put:
 *     tags: [Users]
 *     summary: Update my password
 *     security:
 *       - AuthToken: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateMyPasswordInput'
 *     responses:
 *       200:
 *         description: Password updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 */

/**
 * @swagger
 * /users/profile:
 *   put:
 *     tags: [Users]
 *     summary: Update my profile
 *     security:
 *       - AuthToken: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateMyProfileInput'
 *     responses:
 *       200:
 *         description: Profile updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 */

/**
 * @swagger
 * /users/email:
 *   put:
 *     tags: [Users]
 *     summary: Update my email address
 *     security:
 *       - AuthToken: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateMyEmailInput'
 *     responses:
 *       200:
 *         description: Email updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 */

/**
 * @swagger
 * /users/profile-photo:
 *   delete:
 *     tags: [Users]
 *     summary: Remove my profile photo
 *     security:
 *       - AuthToken: []
 *     responses:
 *       200:
 *         description: Profile photo removed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 */

/**
 * @swagger
 * /users/all-admins:
 *   get:
 *     tags: [Users]
 *     summary: List admins (requires view users permission)
 *     security:
 *       - AuthToken: []
 *     parameters:
 *       - { in: query, name: search, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer } }
 *       - { in: query, name: limit, schema: { type: integer } }
 *       - { in: query, name: isSuspended, schema: { type: string, enum: ['true', 'false'] } }
 *       - { in: query, name: sortKey, schema: { type: string, enum: [firstName, lastName, emailAddress, phoneNumber, createdAt] } }
 *       - { in: query, name: sortDir, schema: { type: string, enum: [asc, desc] } }
 *     responses:
 *       200:
 *         description: Admins retrieved
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Users'
 */

/**
 * @swagger
 * /users:
 *   post:
 *     tags: [Users]
 *     summary: Invite an admin (requires manage users permission)
 *     description: The invitee supplies their name during onboarding.
 *     security:
 *       - AuthToken: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AdminInviteInput'
 *     responses:
 *       200:
 *         description: Invitation sent
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 */

/**
 * @swagger
 * /users/{id}:
 *   delete:
 *     tags: [Users]
 *     summary: Delete an unverified user (requires manage users permission)
 *     description: Deletes the account only if its email address has not been verified.
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     security:
 *       - AuthToken: []
 *     responses:
 *       200:
 *         description: User deleted
 */

/**
 * @swagger
 * /users/all-users:
 *   get:
 *     tags: [Users]
 *     summary: List regular users (requires view users permission)
 *     security:
 *       - AuthToken: []
 *     parameters:
 *       - { in: query, name: search, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer } }
 *       - { in: query, name: limit, schema: { type: integer } }
 *       - { in: query, name: isSuspended, schema: { type: string, enum: ['true', 'false'] } }
 *       - { in: query, name: sortKey, schema: { type: string, enum: [firstName, lastName, emailAddress, phoneNumber, createdAt] } }
 *       - { in: query, name: sortDir, schema: { type: string, enum: [asc, desc] } }
 *     responses:
 *       200:
 *         description: Users retrieved
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Users'
 */

/**
 * @swagger
 * /users/{id}/set-roles:
 *   put:
 *     tags: [Users]
 *     summary: Set an admin's roles (requires manage users permission)
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     security:
 *       - AuthToken: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SetRoleInput'
 *     responses:
 *       200:
 *         description: Roles updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 */

/**
 * @swagger
 * /users/{id}/suspend:
 *   get:
 *     tags: [Users]
 *     summary: Suspend a user or admin (requires manage users permission)
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     security:
 *       - AuthToken: []
 *     responses:
 *       200:
 *         description: Account suspended
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 */

/**
 * @swagger
 * /users/{id}/activate:
 *   get:
 *     tags: [Users]
 *     summary: Activate a user or admin (requires manage users permission)
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     security:
 *       - AuthToken: []
 *     responses:
 *       200:
 *         description: Account activated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 */

/**
 * @swagger
 * /users/{id}/resend-invite:
 *   get:
 *     tags: [Users]
 *     summary: Resend an admin invitation (requires manage users permission)
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     security:
 *       - AuthToken: []
 *     responses:
 *       200:
 *         description: Invitation sent
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 */

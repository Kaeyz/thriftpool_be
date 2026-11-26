/**
 * @swagger
 * /auth/onboarding:
 *   post:
 *     tags: [Auth]
 *     summary: Complete onboarding with an invitation token
 *     description: Invited admins provide their first and last names here before setting a password with the same token.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AdminOnboardingInput'
 *     responses:
 *       200:
 *         description: Onboarding successful
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Login with email and password
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginInput'
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/LoginRes'
 * /auth/refresh-token:
 *   get:
 *     tags: [Auth]
 *     summary: Refresh the access token
 *     security:
 *       - RefreshToken: []
 *     responses:
 *       200:
 *         description: Token refreshed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/RefreshTokenRes'
 * /auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Get the authenticated admin
 *     security:
 *       - AuthToken: []
 *     responses:
 *       200:
 *         description: Authenticated admin
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 * /auth/set-password:
 *   post:
 *     tags: [Auth]
 *     summary: Set a password with a token
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ResetPasswordInput'
 *     responses:
 *       200:
 *         description: Password set
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 * /auth/forgot-password:
 *   post:
 *     tags: [Auth]
 *     summary: Request a password reset
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ForgotInput'
 *     responses:
 *       200:
 *         description: Reset requested
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ForgotRes'
 * /users/notification-preference:
 *   put:
 *     tags: [Users]
 *     summary: Update notification preferences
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
 * /users/verify-account:
 *   put:
 *     tags: [Users]
 *     summary: Request account verification
 *     security:
 *       - AuthToken: []
 *     responses:
 *       200:
 *         description: Verification requested
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HttpRes'
 * /users/password:
 *   put:
 *     tags: [Users]
 *     summary: Update the current password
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
 * /users/profile:
 *   put:
 *     tags: [Users]
 *     summary: Update the current profile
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
 * /users/email:
 *   put:
 *     tags: [Users]
 *     summary: Update the current email address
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
 * /users/profile-photo:
 *   delete:
 *     tags: [Users]
 *     summary: Delete the current admin's profile photo from storage and profile
 *     security:
 *       - AuthToken: []
 *     responses:
 *       200:
 *         description: Profile photo removed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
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
 * /utils/schema:
 *   get:
 *     tags: [Utils]
 *     summary: Get admin API schemas
 *     responses:
 *       200:
 *         description: Schemas retrieved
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

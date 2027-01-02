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
 */

/**
 * @swagger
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
 */

/**
 * @swagger
 * /auth/refresh-token:
 *   get:
 *     tags: [Auth]
 *     summary: Refresh the access token
 *     description: Renews the access token and the HTTP-only refresh cookie for another 24 hours.
 *     security:
 *       - RefreshToken: []
 *     responses:
 *       200:
 *         description: Token refreshed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/RefreshTokenRes'
 */

/**
 * @swagger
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
 */

/**
 * @swagger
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
 */

/**
 * @swagger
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
 */

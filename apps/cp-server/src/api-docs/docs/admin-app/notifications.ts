/**
 * @swagger
 * /notifications:
 *   get:
 *     summary: List the current admin's notifications
 *     tags: [Notifications]
 *     security:
 *       - AuthToken: []
 *     parameters:
 *       - in: query
 *         name: page
 *         type: number
 *       - in: query
 *         name: limit
 *         type: number
 *     responses:
 *       200:
 *         description: Notifications retrieved
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Notifications'
 */

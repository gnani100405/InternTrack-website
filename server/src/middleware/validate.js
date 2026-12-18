const { validationResult } = require('express-validator');

// Runs after express-validator chains; turns failures into one consistent 400 shape.
function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const errors = result.array().map((e) => ({ field: e.path, message: e.msg }));
  res.status(400).json({ message: errors[0].message, errors });
}

module.exports = validate;

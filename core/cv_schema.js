export const cvSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  title: "typoCV Data Schema",
  description: "Schema for CV data files.",
  type: "object",
  required: [
    "schemaVersion",
    "locale",
    "basics",
    "experience",
    "education",
    "projects",
    "skills",
    "languages",
    "achievements"
  ],
  additionalProperties: false,
  $defs: {
    linkItem: {
      type: "object",
      required: ["label", "url"],
      additionalProperties: false,
      properties: {
        label: { type: "string", minLength: 1 },
        url: { type: "string", minLength: 1 }
      }
    },
    tagArray: {
      type: "array",
      minItems: 1,
      uniqueItems: true,
      items: { type: "string", minLength: 1 }
    },
    stringList: {
      type: "array",
      minItems: 1,
      items: { type: "string", minLength: 1 }
    },
    experienceItem: {
      type: "object",
      required: ["id", "visible", "role", "organization", "date"],
      additionalProperties: false,
      properties: {
        id: { type: "string", minLength: 1 },
        visible: { type: "boolean" },
        tags: { $ref: "#/$defs/tagArray" },
        role: { type: "string", minLength: 1 },
        organization: { type: "string", minLength: 1 },
        date: { type: "string", minLength: 1 },
        startDate: { type: ["string", "null"], minLength: 1 },
        endDate: { type: ["string", "null"], minLength: 1 },
        location: { type: "string", minLength: 1 },
        highlights: { $ref: "#/$defs/stringList" },
        links: {
          type: "array",
          minItems: 1,
          items: { $ref: "#/$defs/linkItem" }
        }
      }
    },
    educationItem: {
      type: "object",
      required: ["id", "visible", "degree", "institution", "date"],
      additionalProperties: false,
      properties: {
        id: { type: "string", minLength: 1 },
        visible: { type: "boolean" },
        tags: { "$ref": "#/$defs/tagArray" },
        degree: { type: "string", minLength: 1 },
        institution: { type: "string", minLength: 1 },
        date: { type: "string", minLength: 1 },
        startDate: { type: ["string", "null"], minLength: 1 },
        endDate: { type: ["string", "null"], minLength: 1 },
        location: { type: "string", minLength: 1 },
        details: { $ref: "#/$defs/stringList" },
        highlights: { $ref: "#/$defs/stringList" },
        links: {
          type: "array",
          minItems: 1,
          items: { $ref: "#/$defs/linkItem" }
        }
      }
    },
    projectItem: {
      type: "object",
      required: ["id", "visible", "title", "date"],
      additionalProperties: false,
      properties: {
        id: { type: "string", minLength: 1 },
        visible: { type: "boolean" },
        tags: { $ref: "#/$defs/tagArray" },
        title: { type: "string", minLength: 1 },
        date: { type: "string", minLength: 1 },
        startDate: { type: ["string", "null"], minLength: 1 },
        endDate: { type: ["string", "null"], minLength: 1 },
        location: { type: "string", minLength: 1 },
        highlights: { $ref: "#/$defs/stringList" },
        details: { $ref: "#/$defs/stringList" },
        links: {
          type: "array",
          minItems: 1,
          items: { $ref: "#/$defs/linkItem" }
        }
      }
    },
    skillItem: {
      type: "object",
      required: ["id", "visible", "name"],
      additionalProperties: false,
      properties: {
        id: { type: "string", minLength: 1 },
        visible: { type: "boolean" },
        tags: { $ref: "#/$defs/tagArray" },
        name: { type: "string", minLength: 1 },
        group: { type: "string", minLength: 1 },
        level: { type: "string", minLength: 1 }
      }
    },
    languageItem: {
      type: "object",
      required: ["id", "visible", "name", "level"],
      additionalProperties: false,
      properties: {
        id: { type: "string", minLength: 1 },
        visible: { type: "boolean" },
        tags: { "$ref": "#/$defs/tagArray" },
        name: { "type": "string", minLength: 1 },
        level: { "type": "string", minLength: 1 }
      }
    },
    achievementItem: {
      type: "object",
      required: ["id", "visible", "title", "date"],
      additionalProperties: false,
      properties: {
        id: { type: "string", minLength: 1 },
        visible: { type: "boolean" },
        tags: { "$ref": "#/$defs/tagArray" },
        category: { type: "string", minLength: 1 },
        title: { type: "string", minLength: 1 },
        issuer: { type: "string", minLength: 1 },
        date: { type: "string", minLength: 1 },
        startDate: { type: ["string", "null"], minLength: 1 },
        endDate: { type: ["string", "null"], minLength: 1 },
        highlights: { $ref: "#/$defs/stringList" },
        links: {
          type: "array",
          minItems: 1,
          items: { $ref: "#/$defs/linkItem" }
        }
      }
    }
  },
  properties: {
    schemaVersion: {
      type: "integer",
      const: 1
    },
    locale: {
      type: "string",
      pattern: "^[a-z]{2}(-[A-Z]{2})?$"
    },
    basics: {
      type: "object",
      required: ["fullName"],
      additionalProperties: false,
      properties: {
        fullName: { type: "string", minLength: 1 },
        currentRole: { type: "string", minLength: 1 },
        phone: { type: "string", minLength: 1 },
        email: { type: "string", minLength: 1 },
        photo: {
          type: "object",
          required: ["path"],
          additionalProperties: false,
          properties: {
            path: { type: "string", minLength: 1 },
            alt: { type: "string", minLength: 1 }
          }
        },
        address: {
          type: "object",
          additionalProperties: false,
          properties: {
            street: { type: "string", minLength: 1 },
            postalCode: { type: "string", minLength: 1 },
            city: { type: "string", minLength: 1 },
            region: { type: "string", minLength: 1 },
            country: { type: "string", minLength: 1 }
          }
        },
        links: {
          type: "array",
          minItems: 1,
          items: { $ref: "#/$defs/linkItem" }
        }
      }
    },
    experience: {
      type: "array",
      items: { $ref: "#/$defs/experienceItem" }
    },
    education: {
      type: "array",
      items: { $ref: "#/$defs/educationItem" }
    },
    projects: {
      type: "array",
      items: { $ref: "#/$defs/projectItem" }
    },
    skills: {
      type: "array",
      items: { $ref: "#/$defs/skillItem" }
    },
    languages: {
      type: "array",
      items: { $ref: "#/$defs/languageItem" }
    },
    achievements: {
      type: "array",
      items: { $ref: "#/$defs/achievementItem" }
    },
    presets: {
      type: "object",
      additionalProperties: {
        type: "object",
        required: ["locale"],
        additionalProperties: false,
        properties: {
          locale: {
            type: "string",
            pattern: "^[a-z]{2}(-[A-Z]{2})?$"
          },
          tags: {
            type: "array",
            items: { type: "string", minLength: 1 }
          },
          include: {
            type: "array",
            items: { type: "string", minLength: 1 }
          },
          exclude: {
            type: "array",
            items: { type: "string", minLength: 1 }
          }
        }
      }
    }
  }
};
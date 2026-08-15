pub struct Constants<'a> {
  pub finished: &'a str,
  pub awaiting: &'a str,
  pub ongoing: &'a str,
}

pub const CONSTANTS: Constants = {
  Constants {
    finished: "finished",
    awaiting: "awaiting",
    ongoing: "ongoing",
  }
};

pub fn serialize_i64_as_string<S>(value: &i64, serializer: S) -> Result<S::Ok, S::Error>
where
  S: serde::Serializer,
{
  serializer.serialize_str(&value.to_string())
}

pub struct Constants<'a> {
  pub finished: &'a str,
  pub awaiting: &'a str,
}

pub const CONSTANTS: Constants = {
  Constants {
    finished: "finished",
    awaiting: "awaiting",
  }
};

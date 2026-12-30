
/**
 * パッケージ、フォルダの共通部分のクラス
 */
class Model {
  /**
   * 
   * @param {Object} args - 各種パラメータ
   * @param {string} args.name - パッケージ/フォルダ名
   */
  constructor({
    name='',
  }={}) {
    this.name=name;
  }
  // method
  clone() {
    return new Model({name:this.name});
  }
}
/**
 * パッケージデータのクラス
 * @extends Model
 */
export class PackageModel extends Model {
  /**
   * @param {Object} args - 各種パラメータ
   * @param {string} args.name - パッケージ名
   * @param {?number} args.initOrder - 読込時の並び順
   * @param {boolean} args.toDelete - 書き出し時に削除するか否か
   * @param {boolean} args.uninstalled - 削除済みのパッケージか否か
   * @param {Object} args.props - aviutl2.iniの各種設定項目
   */
  constructor({
    name='',
    initOrder=null, 
    toDelete=false, 
    uninstalled=false, 
    props={},
  }={}) {
    super({name:name});
    this.initOrder   = initOrder;
    this.toDelete    = toDelete;
    this.uninstalled = uninstalled;
    this.props       = structuredClone(props); // {order, hide, labels:[], ...}
  }
  // method
  clone() {
    return new PackageModel({
      name        : this.name,
      initOrder   : this.initOrder,
      toDelete    : this.toDelete,
      uninstalled : this.uninstalled,
      props       : structuredClone(this.props),
    });
  }
}
/**
 * フォントパッケージデータのクラス
 */
export class FontPackageModel extends PackageModel {
  /**
   * @param {Object} args - 各種パラメータ
   * @param {string} args.name - パッケージ名
   * @param {?number} args.initOrder - 読込時の並び順
   * @param {boolean} args.toDelete - 書き出し時に削除するか否か
   * @param {boolean} args.uninstalled - 削除済みのパッケージか否か
   * @param {Object} args.props - 
   * @param {Object} args.fontStyle - 
   * @param {?string} args.fontStyle.fontFamily - 
   * @param {?string} args.fontStyle.fontWeight - 
   * @param {?string} args.fontStyle.fontStretch - 
   */
  constructor({
    name='',
    initOrder=null, 
    toDelete=false, 
    uninstalled=false, 
    props={},
    fontStyle={fontFamily: null, fontWeight: null, fontStretch: null},
  }={}) {
    super({
      name: name,
      initOrder: initOrder,
      toDelete: toDelete,
      uninstalled: uninstalled,
      props: structuredClone(props),
    });
    this.fontStyle   = structuredClone(fontStyle);
  }
  // method
  clone() {
    return new FontPackageModel({
      name        : this.name,
      initOrder   : this.initOrder,
      toDelete    : this.toDelete,
      uninstalled : this.uninstalled,
      props       : structuredClone(this.props),
      fontStyle   : structuredClone(this.fontStyle),
    });
  }
}
/**
 * フォルダデータのクラス
 * @extends Model
 */
export class FolderModel extends Model {
  /**
   * @param {Object} args - 各種パラメータ
   * @param {string} args.name - フォルダ名
   * @param {boolean} args.isOpen - フォルダの開閉状態
   * @param {?number} args.order
   * @param {(PackageModel|FolderModel)[]} args.children - 格納されているデータの配列
   */
  constructor({
    name='',
    isOpen=true,
    order=null,
    children=[],
  }={}) {
    super({name:name});
    this.isOpen = isOpen;
    this.order = order;
    this.children = [...children];
  }
  // method
  clone() {
    return new FolderModel({
      name     : this.name,
      isOpen   : this.isOpen,
      order    : this.order,
      children : this.children.map(model=>model.clone()),
    });
  }
  has(model) {
    const result = this.children.some(child => {
      // folder
      if (child.children) {
        return child.has(model)

      // package
      } else {
        return child===model;
      }
    });
    return result;
  }
}
